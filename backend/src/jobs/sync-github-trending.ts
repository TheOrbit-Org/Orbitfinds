import crypto from "node:crypto";
import { loadConfig } from "../config/env.js";
import { ensureDatabaseIndexes } from "../database/indexes.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";
import type { DiscoveryCandidateDocument } from "../database/schemas.js";
import { fetchGitHubTrendingRepos } from "../integrations/github.js";
import { ProjectClassificationService } from "../intelligence/classification/project-classification.service.js";
import { sanitizeUntrustedText } from "../intelligence/core/security-guard.js";
import { classifyGranularPricing, VerificationPipelineService } from "../intelligence/verification/verification-pipeline.service.js";
import { normalizeUrlKey, slugify } from "../utils/slug.js";

function parseArgs(): { since: "daily" | "weekly" | "monthly"; language?: string; limit: number } {
  let since: "daily" | "weekly" | "monthly" = "daily";
  let language: string | undefined;
  let limit = 15;

  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--since=")) {
      const val = arg.slice("--since=".length);
      if (val === "daily" || val === "weekly" || val === "monthly") since = val;
    } else if (arg.startsWith("--language=")) {
      language = arg.slice("--language=".length).trim() || undefined;
    } else if (arg.startsWith("--limit=")) {
      const n = Number(arg.slice("--limit=".length));
      if (Number.isFinite(n) && n >= 1 && n <= 25) limit = Math.floor(n);
    }
  }
  return { since, language, limit };
}

async function main() {
  const { since, language, limit } = parseArgs();
  const config = loadConfig();
  const startedAt = new Date();
  const jobId = crypto.randomUUID();

  const db = await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
    catalogUri: config.mongoCatalogUri,
    catalogDbName: config.mongoCatalogDbName,
  });

  try {
    await ensureDatabaseIndexes(db);

    const { repos, slugsFound, failedEnrichments } = await fetchGitHubTrendingRepos({
      since,
      language,
      limit,
      token: config.githubToken,
      clientId: config.githubClientId,
      clientSecret: config.githubClientSecret,
    });

    let updatedExisting = 0;
    let verifiedPromoted = 0;
    let manualReview = 0;
    let rejected = 0;

    for (let i = 0; i < repos.length; i++) {
      const repo = repos[i];
      const now = new Date();
      const normRepoKey = normalizeUrlKey(repo.repositoryUrl);
      const normWebKey = normalizeUrlKey(repo.websiteUrl);
      const slug = slugify(repo.name);
      const trendingRank = typeof repo.rawSummary.trendingRank === "number" ? repo.rawSummary.trendingRank : i + 1;
      const dailyTrendBoost = Math.max(70, 99 - trendingRank);

      const orFilters: Array<Record<string, unknown>> = [{ slug }];
      if (normRepoKey) orFilters.push({ normalizedRepoKey: normRepoKey });
      if (normWebKey) orFilters.push({ normalizedWebsiteKey: normWebKey });

      const existing = await db.projects.findOne({ $or: orFilters });
      if (existing) {
        const updateSet: Record<string, unknown> = {
          "metrics.stars": repo.stars,
          "metrics.forks": repo.forks,
          "metrics.trendScoreDaily": Math.max(existing.metrics.trendScoreDaily || 0, dailyTrendBoost),
          lastUpdatedAt: repo.lastPushedAt || existing.lastUpdatedAt,
          updatedAt: now,
        };
        if (repo.licence && (!existing.licence || existing.licence === "Unknown")) {
          updateSet.licence = repo.licence;
        }
        if (repo.archived) {
          updateSet.maintenance = "Archived";
        }
        await db.projects.updateOne({ slug: existing.slug }, { $set: updateSet });
        updatedExisting += 1;
        console.log(`[trending:updated] #${trendingRank} ${existing.slug} (stars=${repo.stars})`);
        continue;
      }

      const cleanDesc = sanitizeUntrustedText(repo.description, 800).text || `${repo.fullName} repository on GitHub.`;
      const cls = ProjectClassificationService.classify({
        name: repo.name,
        description: cleanDesc,
        topics: repo.topics,
        language: repo.language,
        licence: repo.licence,
        websiteUrl: repo.websiteUrl,
        repositoryUrl: repo.repositoryUrl,
      });

      const licenceVerified = Boolean(repo.licence && repo.licence !== "Unknown");
      const pricingInfo = classifyGranularPricing(repo.licence || "Unknown", licenceVerified, cleanDesc);
      const candidateId = `gh-trending-${repo.externalId}`;
      const candidate: DiscoveryCandidateDocument = {
        id: candidateId,
        sourceId: "src-github-oss-trending",
        provider: "github",
        reliabilityTier: "primary",
        externalId: repo.externalId,
        sourceUrl: repo.repositoryUrl,
        status: "DISCOVERED",
        raw: repo.rawSummary,
        normalized: {
          name: cls.name,
          slug,
          shortDescription: cleanDesc.slice(0, 240),
          fullDescription: cleanDesc,
          repositoryUrl: repo.repositoryUrl,
          websiteUrl: repo.websiteUrl || null,
          documentationUrl: null,
          category: cls.categories[0] || "Developer Tools",
          categories: cls.categories.length ? cls.categories : ["Developer Tools"],
          type: cls.type,
          languages: cls.languages,
          technologies: cls.technologies,
          tags: cls.tags,
          licence: repo.licence || "Unknown",
          licenceVerified,
          pricingModel: pricingInfo.pricingModel,
          granularPricing: pricingInfo.granularPricing,
          hosting: cls.hosting,
          platforms: cls.platforms,
          maintenance: repo.archived ? "Archived" : "Active",
          stars: repo.stars,
          forks: repo.forks,
          lastPushedAt: repo.lastPushedAt || null,
          archived: repo.archived,
          owner: repo.fullName.split("/")[0] || null,
        },
        normalizedRepoKey: normRepoKey,
        normalizedWebsiteKey: normWebKey,
        verificationStages: [],
        conflicts: [],
        brokenLinks: [],
        confidenceScore: cls.confidence,
        discoveredAt: now,
        updatedAt: now,
      };

      await db.discoveryCandidates.updateOne(
        { provider: "github", externalId: repo.externalId },
        { $set: candidate },
        { upsert: true }
      );

      const verified = await VerificationPipelineService.verifyCandidate(db, config, candidate);
      if (verified.status === "VERIFIED") {
        const promo = await VerificationPipelineService.promoteVerifiedCandidate(db, verified);
        if (promo.project) {
          await db.projects.updateOne(
            { slug: promo.project.slug },
            { $set: { "metrics.trendScoreDaily": dailyTrendBoost } }
          );
          verifiedPromoted += 1;
          console.log(`[trending:promoted] #${trendingRank} ${promo.project.slug} (stars=${repo.stars}, cat=${verified.normalized.category})`);
        }
      } else if (verified.status === "REJECTED") {
        rejected += 1;
        console.log(`[trending:rejected] #${trendingRank} ${repo.fullName}: ${verified.rejectionReason || "failed checks"}`);
      } else {
        manualReview += 1;
        console.log(`[trending:review] #${trendingRank} ${repo.fullName} (stars=${repo.stars}, status=${verified.status})`);
      }
    }

    // Refresh daily and rising ranking snapshots in orbit_catalog
    for (const w of [
      { window: "daily" as const, sortField: "metrics.trendScoreDaily" },
      { window: "rising" as const, sortField: "metrics.risingScore" },
    ]) {
      const top = await db.projects
        .find({ status: "published" }, { projection: { slug: 1 } })
        .sort({ [w.sortField]: -1 })
        .limit(20)
        .toArray();
      await db.rankingSnapshots.insertOne({
        window: w.window,
        projectSlugs: top.map((p) => p.slug),
        computedAt: new Date(),
      });
    }

    await db.discoveryJobs.insertOne({
      id: jobId,
      sourceId: "src-github-oss-trending",
      provider: "github_trending",
      jobType: "manual",
      startedAt,
      completedAt: new Date(),
      projectsFound: slugsFound,
      projectsUpdated: updatedExisting,
      recordsVerified: verifiedPromoted,
      recordsRejected: rejected,
      duplicates: 0,
      failedRequests: failedEnrichments,
      rateLimitEvents: 0,
      status: "completed",
    });

    console.log("GitHub Trending sync complete:", {
      since,
      language: language || "all",
      slugsFound,
      enriched: repos.length,
      failedEnrichments,
      updatedExisting,
      verifiedPromoted,
      manualReview,
      rejected,
      catalogDb: config.mongoCatalogDbName,
      totalPublishedProjects: await db.projects.countDocuments({ status: "published" }),
    });
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error("GitHub Trending sync failed:", err);
  process.exit(1);
});
