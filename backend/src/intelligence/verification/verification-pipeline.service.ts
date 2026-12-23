import crypto from "node:crypto";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type {
  CandidateStatus,
  DiscoveryCandidateDocument,
  GranularPricingKind,
  PricingModel,
  ProjectDocument,
  SourceReliabilityTier,
  VerificationStageOutcome,
} from "../../database/schemas.js";
import { buildProjectNgrams } from "../../database/seed.js";
import { fetchGitHubRepoMetadata } from "../../integrations/github.js";
import { normalizeUrlKey, slugify } from "../../utils/slug.js";
import { assertSafeOutboundUrl, safeFetchWithRedirectCheck, validateExternalHttpUrl } from "../../utils/ssrf.js";
import { sanitizeUntrustedText } from "../core/security-guard.js";
import { DuplicateDetectionService } from "./duplicate-detection.service.js";
import { computeMetadataDiffs } from "./project-verification.service.js";

const SPAM_OR_NON_PRODUCT_RE = /\b(awesome[- ]list|contributing\.md|code of conduct|sponsor me|buy me a coffee|table of contents|tutorial series)\b/i;

export function classifyGranularPricing(
  licence: string,
  licenceVerified: boolean,
  rawText: string
): { pricingModel: PricingModel; granularPricing: GranularPricingKind } {
  const lower = rawText.toLowerCase();
  const isFossLicence = /^(mit|apache-2\.0|gpl|agpl|lgpl|mpl-2\.0|bsd|isc|eupl|unlicense|cc0)/i.test(licence);
  if (licenceVerified && isFossLicence) {
    if (/\b(cloud hosted plan|paid plan|enterprise plan|freemium|pro tier)\b/i.test(lower)) {
      return { pricingModel: "Freemium", granularPricing: "Freemium" };
    }
    return { pricingModel: "Free", granularPricing: "Open source" };
  }
  if (/\b(bsl|elastic|fsl|source[- ]available|sspl)\b/i.test(`${licence} ${lower}`)) {
    return { pricingModel: "Freemium", granularPricing: "Source available" };
  }
  if (/\b(free tier|free plan|credits available|limited free)\b/i.test(lower)) {
    return { pricingModel: "Freemium", granularPricing: "Free tier" };
  }
  if (/\b(freemium|paid|pricing|subscription)\b/i.test(lower)) {
    return { pricingModel: "Freemium", granularPricing: "Freemium" };
  }
  if (/\bfreeware\b/i.test(lower)) {
    return { pricingModel: "Free", granularPricing: "Freeware" };
  }
  if (/\bfree\b/i.test(lower)) {
    return { pricingModel: "Free", granularPricing: "Free tier" };
  }
  return { pricingModel: "Free", granularPricing: "Unknown pricing" };
}

export function reliabilityWeight(tier: SourceReliabilityTier): number {
  if (tier === "primary") return 3;
  if (tier === "secondary") return 2;
  return 1;
}

/**
 * 9-Stage Mandatory Discovery Verification & Safe Ingestion Engine.
 * Path A saves every raw/normalized item into `discovery_candidates`.
 * Path B promotes only VERIFIED (or admin-reviewed) records into public `projects`.
 */
export class VerificationPipelineService {
  static async verifyCandidate(
    db: DatabaseContext,
    config: AppConfig,
    candidate: DiscoveryCandidateDocument,
    options: { skipLiveNetwork?: boolean } = {}
  ): Promise<DiscoveryCandidateDocument> {
    const nowIso = new Date().toISOString();
    const stages: VerificationStageOutcome[] = [];
    const conflicts: string[] = [];
    const brokenLinks: string[] = [];

    const norm = { ...candidate.normalized };
    let licenceVerified = norm.licenceVerified;
    let repositoryVerified = false;
    let officialWebsiteChecked = false;
    let documentationChecked = false;

    // STAGE 1: Candidate validation (spam / unrelated / meaningful name+desc)
    const cleanName = sanitizeUntrustedText(norm.name, 140).text;
    const cleanDesc = sanitizeUntrustedText(norm.shortDescription, 500).text;
    const hasTargetUrl = Boolean(norm.repositoryUrl || norm.websiteUrl);
    const looksLikeSpam =
      !cleanName ||
      cleanName.length < 2 ||
      cleanDesc.length < 10 ||
      !hasTargetUrl ||
      SPAM_OR_NON_PRODUCT_RE.test(`${cleanName} ${cleanDesc}`);

    stages.push({
      stage: "candidate_validation",
      passed: !looksLikeSpam,
      details: looksLikeSpam
        ? "Rejected: missing meaningful name/description, missing target URL, or non-product spam pattern."
        : "Passed basic identity and spam filtering.",
      checkedAt: nowIso,
    });

    if (looksLikeSpam) {
      return this.persistCandidateOutcome(db, candidate, {
        status: "REJECTED",
        normalized: norm,
        confidenceScore: 0.1,
        conflicts,
        brokenLinks,
        rejectionReason: stages[0].details,
        stages,
      });
    }

    // STAGE 2: SSRF-safe URL validation
    let safeUrlCount = 0;
    for (const [label, urlVal] of [
      ["repository", norm.repositoryUrl],
      ["website", norm.websiteUrl],
      ["documentation", norm.documentationUrl],
    ] as const) {
      if (!urlVal) continue;
      try {
        if (options.skipLiveNetwork) {
          validateExternalHttpUrl(urlVal);
        } else {
          await assertSafeOutboundUrl(urlVal);
        }
        safeUrlCount++;
      } catch (err) {
        brokenLinks.push(`${label}: ${urlVal}`);
        conflicts.push(`Unsafe or invalid ${label} URL rejected (${err instanceof Error ? err.message : "SSRF block"}).`);
      }
    }

    stages.push({
      stage: "url_validation",
      passed: safeUrlCount > 0 && conflicts.length === 0,
      details:
        safeUrlCount > 0 && conflicts.length === 0
          ? `Validated ${safeUrlCount} safe external URL(s).`
          : "One or more candidate URLs failed SSRF or format validation.",
      checkedAt: nowIso,
    });

    if (safeUrlCount === 0) {
      return this.persistCandidateOutcome(db, candidate, {
        status: "REJECTED",
        normalized: norm,
        confidenceScore: 0.15,
        conflicts,
        brokenLinks,
        rejectionReason: "No valid public URL survived SSRF validation.",
        stages,
      });
    }

    // STAGE 3: Authoritative Repository Verification (GitHub REST API)
    const canFetchLive = !options.skipLiveNetwork && config.nodeEnv !== "test";
    const directoryLicence = norm.licence;
    let observedRepoLicence: string | undefined;

    if (canFetchLive && norm.repositoryUrl && norm.repositoryUrl.includes("github.com/")) {
      try {
        const u = new URL(norm.repositoryUrl);
        const parts = u.pathname.replace(/^\/+|\/+$/g, "").split("/");
        if (parts.length >= 2) {
          const repoMeta = await fetchGitHubRepoMetadata(
            parts[0],
            parts[1].replace(/\.git$/i, ""),
            config.githubToken || undefined,
            config.githubClientId || undefined,
            config.githubClientSecret || undefined
          );
          if (!repoMeta) {
            brokenLinks.push(norm.repositoryUrl);
          } else {
            repositoryVerified = true;
            norm.stars = repoMeta.stars;
            norm.forks = repoMeta.forks;
            norm.archived = repoMeta.archived;
            norm.lastPushedAt = repoMeta.lastPushedAt ?? norm.lastPushedAt;
            if (!norm.websiteUrl && repoMeta.websiteUrl) norm.websiteUrl = repoMeta.websiteUrl;
            if (repoMeta.language && !norm.languages.includes(repoMeta.language)) {
              norm.languages = [repoMeta.language, ...norm.languages];
            }
            if (repoMeta.licence) {
              observedRepoLicence = repoMeta.licence;
            }
          }
        }
      } catch {
        // Leave repositoryVerified false when network/rate limit blocks confirmation
      }
    } else if (norm.repositoryUrl && candidate.reliabilityTier === "primary") {
      // Primary forge collector (GitHub/GitLab API) already supplied official API payload
      repositoryVerified = true;
    }

    stages.push({
      stage: "repository_verification",
      passed: repositoryVerified || !norm.repositoryUrl,
      details: repositoryVerified
        ? `Confirmed repository metadata (${norm.stars} stars${norm.archived ? ", ARCHIVED" : ""}).`
        : norm.repositoryUrl
          ? "Repository could not be verified via authoritative forge API."
          : "No source repository URL (service/SaaS listing).",
      checkedAt: nowIso,
    });

    // STAGE 4: Official Website & Documentation Verification
    if (canFetchLive && norm.websiteUrl) {
      try {
        const res = await safeFetchWithRedirectCheck(norm.websiteUrl, {
          method: "HEAD",
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "OrbitDiscovery-Verifier/1.0" },
        });
        if (res.ok || (res.status >= 300 && res.status < 405) || res.status === 405) {
          officialWebsiteChecked = true;
        } else {
          brokenLinks.push(norm.websiteUrl);
        }
      } catch {
        brokenLinks.push(norm.websiteUrl);
      }
    }
    if (canFetchLive && norm.documentationUrl) {
      try {
        const res = await safeFetchWithRedirectCheck(norm.documentationUrl, {
          method: "HEAD",
          signal: AbortSignal.timeout(4000),
          headers: { "User-Agent": "OrbitDiscovery-Verifier/1.0" },
        });
        if (res.ok || res.status === 405) documentationChecked = true;
      } catch {
        // Optional docs check failure recorded
      }
    }

    stages.push({
      stage: "official_source_verification",
      passed: repositoryVerified || officialWebsiteChecked,
      details: `Primary confirmation: repo=${repositoryVerified}, website=${officialWebsiteChecked}, docs=${documentationChecked}.`,
      checkedAt: nowIso,
    });

    // STAGE 5: Licence Verification (never invent unknown licences)
    if (observedRepoLicence) {
      norm.licence = observedRepoLicence;
      licenceVerified = true;
    } else if (candidate.reliabilityTier === "primary" && norm.licence && norm.licence !== "Unknown") {
      licenceVerified = true;
    } else if (!norm.licence) {
      norm.licence = "Unknown";
      licenceVerified = false;
    }
    norm.licenceVerified = licenceVerified;

    stages.push({
      stage: "licence_verification",
      passed: licenceVerified,
      details: licenceVerified ? `Verified licence: ${norm.licence}` : "Licence unverified or unknown.",
      checkedAt: nowIso,
    });

    // STAGE 6: Pricing Classification (separate Open source vs Free tier vs Freemium)
    const pricingInfo = classifyGranularPricing(
      norm.licence,
      licenceVerified,
      `${cleanDesc} ${String(candidate.raw.description || "")}`
    );
    norm.pricingModel = pricingInfo.pricingModel;
    norm.granularPricing = pricingInfo.granularPricing;
    norm.pricingSourceUrl = norm.websiteUrl || norm.repositoryUrl || candidate.sourceUrl;

    stages.push({
      stage: "pricing_verification",
      passed: pricingInfo.granularPricing !== "Unknown pricing",
      details: `Classified pricing as '${pricingInfo.granularPricing}' (${pricingInfo.pricingModel}).`,
      checkedAt: nowIso,
    });

    // STAGE 7: Maintenance Verification
    if (norm.archived) {
      norm.maintenance = "Archived";
    } else if (norm.lastPushedAt) {
      const daysSince = (Date.now() - Date.parse(norm.lastPushedAt)) / 86400_000;
      norm.maintenance = daysSince <= 60 ? "Active" : "Recently updated";
    }

    stages.push({
      stage: "maintenance_verification",
      passed: !norm.archived,
      details: norm.archived ? "Upstream repository is archived (flagged)." : `Maintenance status: ${norm.maintenance}.`,
      checkedAt: nowIso,
    });

    // STAGE 8: Cross-Source Contradiction Detection
    if (
      observedRepoLicence &&
      directoryLicence &&
      directoryLicence !== "Unknown" &&
      observedRepoLicence.toLowerCase() !== directoryLicence.toLowerCase()
    ) {
      conflicts.push(`Licence contradiction: directory reported '${directoryLicence}', repository API reports '${observedRepoLicence}'.`);
    }
    if (norm.archived && String(candidate.raw.claimedActive || "") === "true") {
      conflicts.push("Contradiction: source claimed active, but repository is archived.");
    }
    if (
      /\bfree\b/i.test(String(candidate.raw.pricingNote || "")) &&
      /\bpaid only|enterprise only\b/i.test(cleanDesc)
    ) {
      conflicts.push("Pricing contradiction between directory summary and description.");
    }

    stages.push({
      stage: "cross_source_verification",
      passed: conflicts.length === 0,
      details: conflicts.length === 0 ? "No cross-source contradictions detected." : conflicts.join(" "),
      checkedAt: nowIso,
    });

    // STAGE 9: Final Evidence-Backed Decision
    let confidence = 0.35;
    if (repositoryVerified) confidence += 0.32;
    if (officialWebsiteChecked) confidence += 0.2;
    if (licenceVerified) confidence += 0.1;
    if (candidate.reliabilityTier === "primary") confidence += 0.08;
    if (conflicts.length > 0) confidence -= 0.25;
    if (brokenLinks.length > 0) confidence -= 0.25;
    confidence = Math.max(0.05, Math.min(0.99, Number(confidence.toFixed(2))));

    let finalStatus: CandidateStatus = "NEEDS_MANUAL_REVIEW";
    if (brokenLinks.length > 0 && !repositoryVerified && !officialWebsiteChecked) {
      finalStatus = "UNAVAILABLE";
    } else if (
      candidate.reliabilityTier !== "discovery_only" &&
      (repositoryVerified || officialWebsiteChecked) &&
      conflicts.length === 0 &&
      brokenLinks.length === 0 &&
      !norm.archived &&
      confidence >= 0.7
    ) {
      finalStatus = "VERIFIED";
    } else if (norm.archived && conflicts.length === 0) {
      finalStatus = "NEEDS_MANUAL_REVIEW";
    }

    stages.push({
      stage: "final_decision",
      passed: finalStatus === "VERIFIED",
      details: `Final status: ${finalStatus} (confidence=${confidence}, tier=${candidate.reliabilityTier}).`,
      checkedAt: nowIso,
    });

    const updatedCandidate = await this.persistCandidateOutcome(db, candidate, {
      status: finalStatus,
      normalized: norm,
      confidenceScore: confidence,
      conflicts,
      brokenLinks,
      rejectionReason: finalStatus === "UNAVAILABLE" ? "All candidate URLs failed availability checks." : null,
      stages,
    });

    // Record verification audit log in project_verifications
    await db.projectVerifications.insertOne({
      id: crypto.randomUUID(),
      projectSlug: norm.slug,
      repositoryChecked: repositoryVerified,
      officialWebsiteChecked,
      documentationChecked,
      licenceChecked: licenceVerified,
      maintenanceChecked: true,
      brokenLinks,
      conflicts,
      stale: norm.archived,
      archived: norm.archived,
      evidenceSummary: `Candidate stage-9=${finalStatus}, confidence=${confidence}`,
      checkedAt: new Date(),
    });

    return updatedCandidate;
  }

  private static async persistCandidateOutcome(
    db: DatabaseContext,
    candidate: DiscoveryCandidateDocument,
    outcome: {
      status: CandidateStatus;
      normalized: DiscoveryCandidateDocument["normalized"];
      confidenceScore: number;
      conflicts: string[];
      brokenLinks: string[];
      rejectionReason?: string | null;
      stages: VerificationStageOutcome[];
    }
  ): Promise<DiscoveryCandidateDocument> {
    const now = new Date();
    await db.discoveryCandidates.updateOne(
      { id: candidate.id },
      {
        $set: {
          status: outcome.status,
          normalized: outcome.normalized,
          confidenceScore: outcome.confidenceScore,
          conflicts: outcome.conflicts,
          brokenLinks: outcome.brokenLinks,
          rejectionReason: outcome.rejectionReason ?? null,
          verificationStages: outcome.stages,
          lastVerifiedAt: now,
          updatedAt: now,
        },
      }
    );
    return (await db.discoveryCandidates.findOne({ id: candidate.id }))!;
  }

  /**
   * Path B: Safe Approved Catalogue Storage.
   * Only VERIFIED candidates (or explicit admin-approved overrides) may enter `projects`.
   * Never overwrites verified high-priority metadata with lower-quality source data.
   */
  static async promoteVerifiedCandidate(
    db: DatabaseContext,
    candidate: DiscoveryCandidateDocument,
    options: { approvedByAdmin?: string; categoryOverride?: string } = {}
  ): Promise<{ action: "inserted" | "updated" | "skipped"; project: ProjectDocument | null }> {
    if (candidate.status !== "VERIFIED" && !options.approvedByAdmin) {
      throw new Error(`Cannot publish unverified candidate '${candidate.id}' (status=${candidate.status}).`);
    }

    const norm = candidate.normalized;
    const dup = await DuplicateDetectionService.findDuplicate(db, {
      name: norm.name,
      repositoryUrl: norm.repositoryUrl ?? undefined,
      websiteUrl: norm.websiteUrl ?? undefined,
    });

    const now = new Date();
    const repoStage = candidate.verificationStages.find((s) => s.stage === "repository_verification")?.passed ?? false;
    const webStage = candidate.verificationStages.find((s) => s.stage === "official_source_verification")?.passed ?? false;

    if (dup.existingProject) {
      const existing = dup.existingProject;
      // Preserve higher-quality verified data: never degrade verified fields from lower-tier sources
      const incomingRel = reliabilityWeight(candidate.reliabilityTier);
      const existingVerified = existing.verification.repositoryVerified && existing.verification.officialWebsiteChecked;

      if (existingVerified && incomingRel < 2) {
        return { action: "skipped", project: existing };
      }

      const patch: Partial<ProjectDocument> = {};
      if (norm.stars > existing.metrics.stars) {
        patch["metrics" as keyof ProjectDocument] = { ...existing.metrics, stars: norm.stars, forks: norm.forks } as never;
      }
      if ((norm.licenceVerified && !existing.verification.licenceChecked) || (!existing.licence || existing.licence === "Unknown")) {
        if (norm.licence !== "Unknown") patch.licence = norm.licence;
      }
      if (norm.lastPushedAt && (!existing.lastUpdatedAt || norm.lastPushedAt > existing.lastUpdatedAt)) {
        patch.lastUpdatedAt = norm.lastPushedAt;
        patch.maintenance = norm.maintenance;
      }

      const diffs = computeMetadataDiffs(existing, patch);
      if (diffs.length > 0) {
        await db.projects.updateOne({ slug: existing.slug }, { $set: { ...patch, updatedAt: now } });
        await db.projectChangeHistory.insertOne({
          id: crypto.randomUUID(),
          projectSlug: existing.slug,
          source: `${candidate.provider}:${candidate.sourceId}`,
          diffs,
          recordedAt: now,
        });
      }

      await db.discoveryCandidates.updateOne(
        { id: candidate.id },
        { $set: { duplicateOfSlug: existing.slug, publishedSlug: existing.slug, updatedAt: now } }
      );
      return { action: diffs.length > 0 ? "updated" : "skipped", project: existing };
    }

    const category = options.categoryOverride || norm.category || "Developer Tools";
    const baseSlug = norm.slug || slugify(norm.name) || `project-${candidate.externalId.slice(0, 8)}`;
    const colors: ProjectDocument["color"][] = ["violet", "orange", "green", "blue", "coral", "amber", "lilac"];
    const color = colors[Math.abs(baseSlug.charCodeAt(0) || 0) % colors.length];

    const projectDoc: ProjectDocument = {
      slug: baseSlug,
      name: norm.name,
      mark: norm.name.slice(0, 1).toUpperCase() || "O",
      color,
      kind: `${category.split(" ")[0]} · ${norm.type}`,
      type: norm.type,
      category,
      categories: [...new Set([category, ...norm.categories])],
      shortDescription: norm.shortDescription,
      fullDescription: norm.fullDescription || norm.shortDescription,
      features: norm.tags.slice(0, 4).map((t) => `${t} support`),
      useCases: [`${category} workflows`],
      keywords: [...norm.tags, ...norm.technologies].map((t) => t.toLowerCase()),
      tags: norm.tags.slice(0, 3).length ? norm.tags.slice(0, 3) : [category],
      technologies: norm.technologies.slice(0, 5),
      languages: norm.languages.slice(0, 3),
      alternativesTo: [],
      licence: norm.licence,
      pricing: norm.pricingModel,
      hosting: norm.hosting,
      platforms: norm.platforms,
      maintenance: norm.maintenance,
      source: candidate.provider === "gitlab" ? "GitLab" : norm.repositoryUrl?.includes("github.com") ? "GitHub" : "Official website",
      website: norm.websiteUrl ?? undefined,
      repository: norm.repositoryUrl ?? undefined,
      repositoryName: norm.repositoryUrl?.replace(/^https?:\/\/(?:www\.)?github\.com\//i, ""),
      documentationUrl: norm.documentationUrl ?? undefined,
      screenshots: [],
      latestRelease: norm.latestRelease ?? undefined,
      lastUpdatedAt: norm.lastPushedAt || now.toISOString(),
      normalizedWebsiteKey: normalizeUrlKey(norm.websiteUrl ?? undefined),
      normalizedRepoKey: normalizeUrlKey(norm.repositoryUrl ?? undefined),
      searchNgrams: [],
      verification: {
        repositoryVerified: repoStage,
        officialWebsiteChecked: webStage,
        licenceChecked: norm.licenceVerified,
        maintainerOwnershipVerified: false,
        maintenanceChecked: true,
        verifiedAt: now.toISOString(),
        verifiedBy: options.approvedByAdmin || "automated_pipeline",
        notes: `Verified via ${candidate.provider} (confidence ${candidate.confidenceScore})`,
      },
      metrics: {
        stars: norm.stars,
        forks: norm.forks,
        views: 10,
        saves: 0,
        outboundClicks: 0,
        searchHits: 0,
        trendScoreDaily: Math.min(82, Math.round(Math.log10(Math.max(10, norm.stars || 50)) * 16)),
        trendScoreWeekly: Math.min(82, Math.round(Math.log10(Math.max(10, norm.stars || 50)) * 16)),
        trendScoreMonthly: Math.min(82, Math.round(Math.log10(Math.max(10, norm.stars || 50)) * 16)),
        risingScore: 68,
        dataQualityScore: Math.round(candidate.confidenceScore * 95),
      },
      editorsPick: false,
      status: "published",
      createdAt: now,
      updatedAt: now,
    };
    projectDoc.searchNgrams = buildProjectNgrams(projectDoc);

    await db.projects.insertOne(projectDoc);
    await db.discoveryCandidates.updateOne(
      { id: candidate.id },
      { $set: { status: "VERIFIED", publishedSlug: baseSlug, updatedAt: now } }
    );
    await db.sourceEvidence.updateOne(
      { sourceId: candidate.sourceId, externalId: candidate.externalId },
      {
        $setOnInsert: {
          id: crypto.randomUUID(),
          sourceId: candidate.sourceId,
          provider: candidate.provider,
          externalId: candidate.externalId,
          sourceUrl: candidate.sourceUrl,
          candidateName: norm.name,
          retrievedAt: candidate.discoveredAt,
        },
        $set: {
          classifiedCategory: category,
          classifierConfidence: candidate.confidenceScore,
          lastCheckedAt: now,
        },
      },
      { upsert: true }
    );

    return { action: "inserted", project: projectDoc };
  }
}
