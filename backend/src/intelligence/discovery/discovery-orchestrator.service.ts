import crypto from "node:crypto";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type {
  DiscoveryCandidateDocument,
  DiscoverySourceDocument,
  RawDiscoveryRecordDocument,
} from "../../database/schemas.js";
import { normalizeUrlKey, slugify } from "../../utils/slug.js";
import { ProjectClassificationService } from "../classification/project-classification.service.js";
import { DuplicateDetectionService } from "../verification/duplicate-detection.service.js";
import { ProjectVerificationService } from "../verification/project-verification.service.js";
import { classifyGranularPricing, VerificationPipelineService } from "../verification/verification-pipeline.service.js";
import { defaultConnectorRegistry, type SourceConnectorRegistry } from "./connectors.js";

export type RefreshTier = "emerging" | "active" | "stable" | "archived";

export function selectRefreshTier(lastUpdatedAt?: string, stars = 0, archived = false): RefreshTier {
  if (archived) return "archived";
  const ageDays = lastUpdatedAt ? (Date.now() - Date.parse(lastUpdatedAt)) / 86400_000 : 999;
  if (ageDays <= 14 || stars < 500) return "emerging";
  if (ageDays <= 60) return "active";
  return "stable";
}

export function shouldRefreshOnIncrementalRun(tier: RefreshTier, lastChecked?: Date): boolean {
  if (!lastChecked) return true;
  const elapsedHours = (Date.now() - lastChecked.getTime()) / 3_600_000;
  if (tier === "emerging") return elapsedHours >= 12;
  if (tier === "active") return elapsedHours >= 24;
  if (tier === "stable") return elapsedHours >= 72;
  return elapsedHours >= 168;
}

/**
 * Automated Discovery & Ingestion Orchestrator
 * Implements Path A (`discovery_candidates`) -> 9-stage Verification Pipeline ->
 * Path B (safe promotion to approved `projects` catalogue), with checkpoints,
 * bounded rate limits, error isolation, and full provenance/job audit trails.
 */
export class DiscoveryOrchestrator {
  constructor(private readonly registry: SourceConnectorRegistry = defaultConnectorRegistry) {}

  async runSource(
    db: DatabaseContext,
    config: AppConfig,
    source: DiscoverySourceDocument,
    options: { skipLiveVerificationNetwork?: boolean; jobType?: "scheduled" | "manual" } = {}
  ): Promise<{
    ingested: number;
    verifiedPromoted: number;
    manualReview: number;
    rejected: number;
    duplicates: number;
    skipped: number;
    failed: number;
  }> {
    const startedAt = new Date();
    const jobId = crypto.randomUUID();
    const connector = this.registry.get(source.provider);

    if (!connector) {
      await db.discoveryJobs.insertOne({
        id: jobId,
        sourceId: source.id,
        provider: source.provider,
        jobType: options.jobType || "manual",
        startedAt,
        completedAt: new Date(),
        projectsFound: 0,
        projectsUpdated: 0,
        recordsVerified: 0,
        recordsRejected: 0,
        duplicates: 0,
        failedRequests: 1,
        rateLimitEvents: 0,
        status: "failed",
        errorSummary: `Unsupported connector: ${source.provider}`,
      });
      throw new Error(`Unsupported discovery provider: ${source.provider}`);
    }

    const allowed = await connector.handleRateLimit();
    if (!allowed) {
      await db.discoverySources.updateOne(
        { id: source.id },
        { $set: { status: "rate_limited", lastRunAt: startedAt, updatedAt: new Date() } }
      );
      await db.discoveryJobs.insertOne({
        id: jobId,
        sourceId: source.id,
        provider: source.provider,
        jobType: options.jobType || "manual",
        startedAt,
        completedAt: new Date(),
        projectsFound: 0,
        projectsUpdated: 0,
        recordsVerified: 0,
        recordsRejected: 0,
        duplicates: 0,
        failedRequests: 0,
        rateLimitEvents: 1,
        status: "rate_limited",
        errorSummary: "Per-source token bucket exhausted",
      });
      return { ingested: 0, verifiedPromoted: 0, manualReview: 0, rejected: 0, duplicates: 0, skipped: 0, failed: 0 };
    }

    const meta = connector.getSourceMetadata();
    const reliabilityTier = source.reliabilityTier || meta.reliabilityTier || "secondary";

    let rawItems: unknown[] = [];
    let failedRequests = 0;
    const ctx = {
      queryOrUrl: source.queryOrUrl,
      limit: 12,
      checkpoint: source.checkpoint,
      githubToken: config.githubToken,
      githubClientId: config.githubClientId,
      githubClientSecret: config.githubClientSecret,
      gitlabToken: config.gitlabToken,
      externalSearchUrl: config.externalSearchUrl,
      externalSearchApiKey: config.externalSearchApiKey,
    };

    try {
      rawItems = await connector.collect(ctx);
    } catch (err) {
      failedRequests++;
      const reported = connector.reportErrors(err);
      await db.discoverySources.updateOne(
        { id: source.id },
        {
          $set: {
            status: reported.retryable ? "rate_limited" : "failed",
            lastRunAt: startedAt,
            lastStatus: `failed: ${reported.message}`,
            updatedAt: new Date(),
          },
        }
      );
      await db.discoveryJobs.insertOne({
        id: jobId,
        sourceId: source.id,
        provider: source.provider,
        jobType: options.jobType || "manual",
        startedAt,
        completedAt: new Date(),
        projectsFound: 0,
        projectsUpdated: 0,
        recordsVerified: 0,
        recordsRejected: 0,
        duplicates: 0,
        failedRequests,
        rateLimitEvents: reported.retryable ? 1 : 0,
        status: reported.retryable ? "rate_limited" : "failed",
        errorSummary: reported.message,
      });
      throw err;
    }

    let ingested = 0;
    let verifiedPromoted = 0;
    let manualReview = 0;
    let rejected = 0;
    let duplicates = 0;
    let skipped = 0;
    let nextCheckpoint = source.checkpoint;

    for (const rawItem of rawItems) {
      const normalized = connector.normalize(rawItem, ctx);
      if (!normalized) {
        skipped++;
        continue;
      }

      if (typeof normalized.rawSummary?._nextCheckpoint === "string") {
        nextCheckpoint = normalized.rawSummary._nextCheckpoint;
      }

      const validation = await connector.validate(normalized);
      if (!validation.valid) {
        rejected++;
        continue;
      }

      const classified = ProjectClassificationService.classify({
        name: normalized.name,
        description: normalized.description,
        topics: normalized.topics,
        language: normalized.language,
        licence: normalized.licence,
        websiteUrl: normalized.websiteUrl,
        repositoryUrl: normalized.repositoryUrl,
        documentationUrl: normalized.documentationUrl,
        fallbackCategory: source.defaultCategory,
      });

      const dup = await DuplicateDetectionService.findDuplicate(db, {
        name: normalized.name,
        repositoryUrl: normalized.repositoryUrl,
        websiteUrl: normalized.websiteUrl,
      });

      const pricingInfo = classifyGranularPricing(
        classified.licence,
        Boolean(normalized.licence && normalized.licence !== "Unknown"),
        normalized.description
      );

      // Path A: Store candidate in `discovery_candidates` first
      const candidateId = crypto.randomUUID();
      const now = new Date();
      const candidateDoc: DiscoveryCandidateDocument = {
        id: candidateId,
        sourceId: source.id,
        provider: normalized.provider,
        reliabilityTier,
        externalId: normalized.externalId,
        sourceUrl: normalized.sourceUrl,
        status: "DISCOVERED",
        raw: normalized.rawSummary,
        normalized: {
          name: classified.name,
          slug: slugify(classified.name) || `candidate-${normalized.externalId.slice(0, 10)}`,
          shortDescription: classified.shortDescription,
          fullDescription: normalized.description,
          repositoryUrl: normalized.repositoryUrl ?? null,
          websiteUrl: normalized.websiteUrl ?? null,
          documentationUrl: normalized.documentationUrl ?? null,
          category: classified.categories[0] || source.defaultCategory,
          categories: classified.categories,
          type: classified.type,
          languages: classified.languages,
          technologies: classified.technologies,
          tags: classified.tags,
          licence: classified.licence,
          licenceVerified: false,
          pricingModel: pricingInfo.pricingModel,
          granularPricing: pricingInfo.granularPricing,
          pricingSourceUrl: normalized.websiteUrl || normalized.repositoryUrl || normalized.sourceUrl,
          hosting: classified.hosting,
          platforms: classified.platforms,
          maintenance: normalized.archived ? "Archived" : "Active",
          stars: normalized.stars,
          forks: typeof normalized.rawSummary.forks === "number" ? normalized.rawSummary.forks : 0,
          openIssues: typeof normalized.rawSummary.openIssues === "number" ? normalized.rawSummary.openIssues : null,
          lastPushedAt: normalized.lastPushedAt ?? null,
          archived: normalized.archived,
          defaultBranch: typeof normalized.rawSummary.defaultBranch === "string" ? normalized.rawSummary.defaultBranch : null,
          owner: typeof normalized.rawSummary.fullName === "string" ? normalized.rawSummary.fullName.split("/")[0] : null,
        },
        normalizedRepoKey: normalizeUrlKey(normalized.repositoryUrl),
        normalizedWebsiteKey: normalizeUrlKey(normalized.websiteUrl),
        duplicateOfSlug: dup.existingProject?.slug ?? null,
        confidenceScore: 0.4,
        conflicts: [],
        brokenLinks: [],
        verificationStages: [],
        discoveredAt: now,
        updatedAt: now,
      };

      const candidateUpsert = await db.discoveryCandidates.updateOne(
        { provider: normalized.provider, externalId: normalized.externalId },
        { $setOnInsert: candidateDoc },
        { upsert: true }
      );

      const persistedCandidate = await db.discoveryCandidates.findOne({
        provider: normalized.provider,
        externalId: normalized.externalId,
      });

      // Record Path A source provenance so attribution is retained regardless of verification outcome
      await db.sourceEvidence.updateOne(
        { sourceId: source.id, externalId: normalized.externalId },
        {
          $setOnInsert: {
            id: crypto.randomUUID(),
            sourceId: source.id,
            provider: normalized.provider,
            externalId: normalized.externalId,
            sourceUrl: normalized.sourceUrl,
            candidateName: classified.name,
            classifiedCategory: classified.categories[0] || source.defaultCategory,
            classifierConfidence: classified.confidence,
            retrievedAt: now,
          },
          $set: {
            lastCheckedAt: now,
          },
        },
        { upsert: true }
      );

      if (dup.isDuplicate) duplicates++;
      if (candidateUpsert.upsertedCount > 0 && !dup.isDuplicate) {
        ingested++;
      }

      // Run 9-stage Verification Pipeline & conditionally promote ONLY VERIFIED candidates
      if (persistedCandidate && persistedCandidate.status === "DISCOVERED") {
        const verifiedCandidate = await VerificationPipelineService.verifyCandidate(
          db,
          config,
          persistedCandidate,
          { skipLiveNetwork: options.skipLiveVerificationNetwork ?? config.nodeEnv === "test" }
        );

        if (verifiedCandidate.status === "VERIFIED") {
          const promo = await VerificationPipelineService.promoteVerifiedCandidate(db, verifiedCandidate);
          if (promo.action === "inserted" || promo.action === "updated") {
            verifiedPromoted++;
          }
        } else if (verifiedCandidate.status === "REJECTED" || verifiedCandidate.status === "UNAVAILABLE") {
          rejected++;
        } else {
          manualReview++;
        }
      }

      // Maintain legacy `rawDiscoveryRecords` view compatibility
      const legacyStatus: RawDiscoveryRecordDocument["reviewStatus"] = dup.isDuplicate ? "duplicate" : "pending";
      await db.rawDiscoveryRecords.updateOne(
        { provider: normalized.provider, externalId: normalized.externalId },
        {
          $setOnInsert: {
            id: candidateId,
            sourceId: source.id,
            provider: normalized.provider,
            externalId: normalized.externalId,
            name: normalized.name,
            description: classified.shortDescription,
            repositoryUrl: normalized.repositoryUrl || normalized.sourceUrl,
            websiteUrl: normalized.websiteUrl,
            normalizedRepoKey: normalizeUrlKey(normalized.repositoryUrl),
            normalizedWebsiteKey: normalizeUrlKey(normalized.websiteUrl),
            licence: classified.licence,
            stars: normalized.stars,
            topics: classified.tags,
            language: normalized.language,
            lastPushedAt: normalized.lastPushedAt,
            duplicateOfSlug: dup.existingProject?.slug ?? null,
            reviewStatus: legacyStatus,
            rawPayloadSummary: {
              ...normalized.rawSummary,
              classifiedCategories: classified.categories,
              classifiedType: classified.type,
              classifierConfidence: classified.confidence,
              promptInjectionSanitized: classified.promptInjectionSanitized,
            },
            ingestedAt: now,
          },
        },
        { upsert: true }
      );
    }

    const completedAt = new Date();
    await db.discoverySources.updateOne(
      { id: source.id },
      {
        $set: {
          status: "enabled",
          checkpoint: nextCheckpoint,
          lastRunAt: completedAt,
          lastSuccessAt: completedAt,
          lastStatus: `ok (${ingested} discovered, ${verifiedPromoted} verified, ${manualReview} review, ${rejected} rejected)`,
          lastIngestedCount: ingested,
          updatedAt: completedAt,
        },
        $inc: {
          "stats.totalRuns": 1,
          "stats.totalDiscovered": ingested,
          "stats.totalVerified": verifiedPromoted,
          "stats.totalRejected": rejected,
        },
      }
    );

    await db.discoveryJobs.insertOne({
      id: jobId,
      sourceId: source.id,
      provider: source.provider,
      jobType: options.jobType || "manual",
      startedAt,
      completedAt,
      projectsFound: rawItems.length,
      projectsUpdated: verifiedPromoted,
      recordsVerified: verifiedPromoted,
      recordsRejected: rejected,
      duplicates,
      failedRequests,
      rateLimitEvents: 0,
      checkpoint: nextCheckpoint,
      status: "completed",
    });

    return { ingested, verifiedPromoted, manualReview, rejected, duplicates, skipped, failed: failedRequests };
  }

  /**
   * Incremental daily catalog freshness verification sweep (respects activity tiers).
   */
  async runIncrementalVerificationSweep(db: DatabaseContext, config: AppConfig, maxChecks = 8) {
    const projects = await db.projects
      .find({ status: "published" })
      .sort({ "verification.verifiedAt": 1 })
      .limit(25)
      .toArray();

    let checked = 0;
    let conflictsFound = 0;

    for (const proj of projects) {
      if (checked >= maxChecks) break;
      const tier = selectRefreshTier(proj.lastUpdatedAt, proj.metrics.stars, proj.maintenance === "Archived");
      const lastVerified = proj.verification.verifiedAt ? new Date(proj.verification.verifiedAt) : undefined;
      if (!shouldRefreshOnIncrementalRun(tier, lastVerified)) continue;

      const report = await ProjectVerificationService.verifyProject(db, config, proj);
      checked++;
      if (report.conflicts.length > 0 || report.brokenLinks.length > 0) {
        conflictsFound++;
      }
    }

    return { checked, conflictsFound };
  }
}

export const defaultDiscoveryOrchestrator = new DiscoveryOrchestrator();
