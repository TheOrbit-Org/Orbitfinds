import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type { DiscoverySourceDocument, ProjectDocument } from "../../database/schemas.js";
import { buildProjectNgrams } from "../../database/seed.js";
import { ProjectClassificationService } from "../../intelligence/classification/project-classification.service.js";
import { defaultDiscoveryOrchestrator } from "../../intelligence/discovery/discovery-orchestrator.service.js";
import { slugify } from "../../utils/slug.js";
import { safeFetchWithRedirectCheck } from "../../utils/ssrf.js";

export async function runDiscoverySource(
  db: DatabaseContext,
  config: AppConfig,
  source: DiscoverySourceDocument
): Promise<{ ingested: number; duplicates: number; skipped: number }> {
  const res = await defaultDiscoveryOrchestrator.runSource(db, config, source);
  return { ingested: res.ingested, duplicates: res.duplicates, skipped: res.skipped };
}

export async function approveRawDiscoveryRecord(
  db: DatabaseContext,
  recordId: string,
  reviewerSub: string,
  categoryOverride?: string
): Promise<ProjectDocument> {
  const raw = await db.rawDiscoveryRecords.findOne({ id: recordId });
  if (!raw) {
    throw new Error("Raw discovery record not found.");
  }

  let websiteVerified = false;
  if (raw.websiteUrl) {
    try {
      const resp = await safeFetchWithRedirectCheck(raw.websiteUrl, { method: "HEAD" });
      websiteVerified = resp.ok || resp.status === 405;
    } catch {
      websiteVerified = false;
    }
  }

  const baseSlug = slugify(raw.name) || `project-${raw.externalId}`;
  const slugConflict = await db.projects.findOne({ slug: baseSlug });
  const slug = slugConflict ? `${baseSlug}-${raw.externalId.slice(-4)}` : baseSlug;
  const sourceDoc = await db.discoverySources.findOne({ id: raw.sourceId });
  const primaryCategory = categoryOverride || sourceDoc?.defaultCategory || "Developer Tools";
  const classified = ProjectClassificationService.classify({
    name: raw.name,
    description: raw.description,
    topics: raw.topics,
    language: raw.language,
    licence: raw.licence,
    websiteUrl: raw.websiteUrl,
    repositoryUrl: raw.repositoryUrl,
    fallbackCategory: primaryCategory,
  });
  const categories = [...new Set([primaryCategory, ...classified.categories])];
  const now = new Date();
  const colors: ProjectDocument["color"][] = ["violet", "orange", "green", "blue", "coral", "amber", "lilac"];
  const color = colors[Math.abs(slug.charCodeAt(0) || 0) % colors.length];

  const doc: ProjectDocument = {
    slug,
    name: raw.name,
    mark: raw.name.slice(0, 1).toUpperCase() || "O",
    color,
    kind: `${primaryCategory.split(" ")[0]} · ${raw.provider === "gitlab" ? "GitLab" : "OSS"}`,
    type: categories.includes("Artificial Intelligence") ? "AI" : "OSS",
    category: primaryCategory,
    categories,
    shortDescription: raw.description || `${raw.name} discovered via ${raw.provider}.`,
    fullDescription: `${raw.description}\n\nDiscovered via ${raw.provider} automated pipeline and reviewed before publication.`,
    features: raw.topics.slice(0, 4).map((t) => `Supports ${t}`),
    useCases: [`${primaryCategory} workflows`],
    keywords: raw.topics,
    tags: raw.topics.slice(0, 3).length ? raw.topics.slice(0, 3) : [primaryCategory],
    technologies: raw.topics.slice(0, 4),
    languages: raw.language ? [raw.language] : [],
    alternativesTo: [],
    licence: raw.licence || "Unspecified",
    pricing: "Free",
    hosting: raw.topics.some((t) => t.toLowerCase().includes("self")) ? ["Self-hosted"] : ["Local"],
    platforms: ["Linux", "Web"],
    maintenance: "Active",
    source: raw.provider === "gitlab" ? "GitLab" : "GitHub",
    website: raw.websiteUrl,
    repository: raw.repositoryUrl,
    repositoryName: raw.name,
    gitlabRepository: raw.provider === "gitlab" ? raw.repositoryUrl : undefined,
    screenshots: [],
    lastUpdatedAt: raw.lastPushedAt || now.toISOString(),
    normalizedWebsiteKey: raw.normalizedWebsiteKey,
    normalizedRepoKey: raw.normalizedRepoKey,
    searchNgrams: [],
    verification: {
      repositoryVerified: Boolean(raw.repositoryUrl),
      officialWebsiteChecked: websiteVerified,
      licenceChecked: Boolean(raw.licence),
      maintainerOwnershipVerified: false,
      maintenanceChecked: true,
      verifiedAt: now.toISOString(),
      verifiedBy: reviewerSub,
    },
    metrics: {
      stars: raw.stars,
      forks: 0,
      views: 10,
      saves: 0,
      outboundClicks: 0,
      searchHits: 0,
      trendScoreDaily: Math.min(75, Math.round(Math.log10(Math.max(10, raw.stars)) * 15)),
      trendScoreWeekly: Math.min(75, Math.round(Math.log10(Math.max(10, raw.stars)) * 15)),
      trendScoreMonthly: Math.min(75, Math.round(Math.log10(Math.max(10, raw.stars)) * 15)),
      risingScore: 65,
      dataQualityScore: 82,
    },
    editorsPick: false,
    status: "published",
    createdAt: now,
    updatedAt: now,
  };
  doc.searchNgrams = buildProjectNgrams(doc);

  await db.projects.insertOne(doc);
  await db.rawDiscoveryRecords.updateOne(
    { id: recordId },
    { $set: { reviewStatus: "approved", duplicateOfSlug: slug } }
  );
  return doc;
}
