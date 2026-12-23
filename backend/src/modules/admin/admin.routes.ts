import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type { ProjectDocument } from "../../database/schemas.js";
import { buildProjectNgrams } from "../../database/seed.js";
import { sanitizeUntrustedText } from "../../intelligence/core/security-guard.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { normalizeUrlKey, slugify } from "../../utils/slug.js";
import { validateExternalHttpUrl } from "../../utils/ssrf.js";
import { approveRawDiscoveryRecord, runDiscoverySource } from "../discovery/discovery.service.js";
import { defaultConnectorRegistry } from "../../intelligence/discovery/connectors.js";
import { getDiscoveryModel } from "../../intelligence/models/discovery-model.js";
import { ModelProviderService } from "../../intelligence/providers/model-provider.service.js";
import { defaultDiscoveryOrchestrator } from "../../intelligence/discovery/discovery-orchestrator.service.js";
import { ProjectVerificationService } from "../../intelligence/verification/project-verification.service.js";
import { VerificationPipelineService } from "../../intelligence/verification/verification-pipeline.service.js";

async function writeAuditLog(
  db: DatabaseContext,
  actorSub: string,
  actorEmail: string | undefined,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {}
) {
  await db.auditLogs.insertOne({
    actorSub,
    actorEmail,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date(),
  });
}

export function registerAdminRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  config: AppConfig,
  requireAdmin: (req: never, rep: never) => Promise<void>
): void {
  const preHandler = requireAdmin as never;

  app.get("/api/v1/admin/overview", { preHandler }, async () => {
    const [
      projectCount,
      pendingSubmissions,
      pendingDiscovery,
      openReports,
      pendingCandidates,
      userCount,
      categoryCount,
      sourceCount,
      recentAudit,
    ] = await Promise.all([
      db.projects.countDocuments({}),
      db.submissions.countDocuments({ status: { $in: ["submitted", "under_review", "additional_info_required"] } }),
      db.rawDiscoveryRecords.countDocuments({ reviewStatus: "pending" }),
      db.listingReports.countDocuments({ status: "open" }),
      db.discoveryCandidates.countDocuments({ status: { $in: ["PENDING_VERIFICATION", "NEEDS_MANUAL_REVIEW"] } }),
      db.userProfiles.countDocuments({}),
      db.categories.countDocuments({}),
      db.discoverySources.countDocuments({}),
      db.auditLogs.find({}).sort({ createdAt: -1 }).limit(10).toArray(),
    ]);

    return {
      metrics: {
        projectCount,
        pendingSubmissions,
        pendingDiscovery,
        openReports,
        pendingCandidates,
        userCount,
        categoryCount,
        sourceCount,
      },
      recentAudit,
    };
  });

  app.get("/api/v1/admin/projects", { preHandler }, async () => {
    const items = await db.projects.find({}).sort({ updatedAt: -1 }).limit(200).toArray();
    return { items };
  });

  app.patch("/api/v1/admin/projects/:slug", { preHandler }, async (request) => {
    const { slug } = z.object({ slug: z.string().min(1) }).parse(request.params);
    const body = z
      .object({
        status: z.enum(["published", "archived", "draft"]).optional(),
        editorsPick: z.boolean().optional(),
        maintenance: z.enum(["Active", "Recently updated", "Archived"]).optional(),
        verification: z
          .object({
            repositoryVerified: z.boolean().optional(),
            officialWebsiteChecked: z.boolean().optional(),
            licenceChecked: z.boolean().optional(),
            maintainerOwnershipVerified: z.boolean().optional(),
            maintenanceChecked: z.boolean().optional(),
            notes: z.string().max(400).optional(),
          })
          .optional(),
      })
      .parse(request.body);

    const existing = await db.projects.findOne({ slug });
    if (!existing) throw notFound("Project not found.");

    const now = new Date();
    const nextVerification = body.verification
      ? {
          ...existing.verification,
          ...body.verification,
          verifiedAt: now.toISOString(),
          verifiedBy: request.authUser!.sub,
        }
      : existing.verification;

    await db.projects.updateOne(
      { slug },
      {
        $set: {
          ...(body.status ? { status: body.status } : {}),
          ...(body.editorsPick !== undefined ? { editorsPick: body.editorsPick } : {}),
          ...(body.maintenance ? { maintenance: body.maintenance } : {}),
          verification: nextVerification,
          updatedAt: now,
        },
      }
    );

    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "ADMIN_PROJECT_UPDATED", "project", slug, body);
    const updated = await db.projects.findOne({ slug });
    return { project: updated };
  });

  app.delete("/api/v1/admin/projects/:slug", { preHandler }, async (request) => {
    const { slug } = z.object({ slug: z.string().min(1) }).parse(request.params);
    const res = await db.projects.deleteOne({ slug });
    if (res.deletedCount === 0) throw notFound("Project not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "ADMIN_PROJECT_DELETED", "project", slug);
    return { deleted: true, slug };
  });

  app.get("/api/v1/admin/submissions", { preHandler }, async () => {
    const items = await db.submissions.find({}).sort({ createdAt: -1 }).limit(200).toArray();
    return { items };
  });

  app.post("/api/v1/admin/submissions/:id/review", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z
      .object({
        status: z.enum(["under_review", "additional_info_required", "approved", "rejected"]),
        notes: z.string().trim().max(1000).default(""),
      })
      .parse(request.body);

    const subDoc = await db.submissions.findOne({ _id: id });
    if (!subDoc) throw notFound("Submission not found.");

    const now = new Date();
    let publishedSlug = subDoc.publishedProjectSlug;

    if (body.status === "approved" && !publishedSlug) {
      if (subDoc.websiteUrl) validateExternalHttpUrl(subDoc.websiteUrl);
      if (subDoc.repositoryUrl) validateExternalHttpUrl(subDoc.repositoryUrl);

      const cleanName = sanitizeUntrustedText(subDoc.projectName, 160).text;
      const cleanShort = sanitizeUntrustedText(subDoc.shortDescription, 400).text;
      const cleanFull = sanitizeUntrustedText(subDoc.fullDescription, 5000).text;
      const cleanLicence = sanitizeUntrustedText(subDoc.licence, 80).text || "MIT";

      const baseSlug = slugify(cleanName) || `project-${id.slice(-6)}`;
      const conflictProj = await db.projects.findOne({ slug: baseSlug });
      publishedSlug = conflictProj ? `${baseSlug}-${id.slice(-4)}` : baseSlug;

      const proj: ProjectDocument = {
        slug: publishedSlug,
        name: cleanName,
        mark: cleanName.slice(0, 1).toUpperCase() || "O",
        color: "orange",
        kind: `${subDoc.category.split(" ")[0]} · ${subDoc.type}`,
        type: subDoc.type,
        category: subDoc.category,
        categories: [subDoc.category],
        shortDescription: cleanShort,
        fullDescription: cleanFull,
        features: [],
        useCases: [],
        keywords: [...subDoc.technologies, ...subDoc.languages, subDoc.category],
        tags: subDoc.technologies.slice(0, 3).length ? subDoc.technologies.slice(0, 3) : [subDoc.category],
        technologies: subDoc.technologies,
        languages: subDoc.languages,
        alternativesTo: [],
        licence: cleanLicence,
        pricing: subDoc.pricing,
        hosting: subDoc.hosting,
        platforms: subDoc.platforms,
        maintenance: "Active",
        source: subDoc.repositoryUrl?.includes("gitlab.com")
          ? "GitLab"
          : subDoc.repositoryUrl?.includes("github.com")
            ? "GitHub"
            : "Official website",
        website: subDoc.websiteUrl,
        repository: subDoc.repositoryUrl,
        documentationUrl: subDoc.documentationUrl,
        screenshots: subDoc.screenshots,
        lastUpdatedAt: now.toISOString(),
        normalizedWebsiteKey: normalizeUrlKey(subDoc.websiteUrl),
        normalizedRepoKey: normalizeUrlKey(subDoc.repositoryUrl),
        searchNgrams: [],
        verification: {
          repositoryVerified: Boolean(subDoc.repositoryUrl),
          officialWebsiteChecked: Boolean(subDoc.websiteUrl),
          licenceChecked: Boolean(subDoc.licence),
          maintainerOwnershipVerified: false,
          maintenanceChecked: true,
          verifiedAt: now.toISOString(),
          verifiedBy: request.authUser!.sub,
        },
        metrics: {
          stars: 0,
          forks: 0,
          views: 1,
          saves: 0,
          outboundClicks: 0,
          searchHits: 0,
          trendScoreDaily: 40,
          trendScoreWeekly: 40,
          trendScoreMonthly: 40,
          risingScore: 70,
          dataQualityScore: 84,
        },
        editorsPick: false,
        status: "published",
        createdAt: now,
        updatedAt: now,
      };
      proj.searchNgrams = buildProjectNgrams(proj);
      await db.projects.insertOne(proj);
    }

    await db.submissions.updateOne(
      { _id: id },
      {
        $set: {
          status: body.status,
          reviewerNotes: body.notes,
          reviewedBy: request.authUser!.sub,
          reviewedAt: now,
          ...(publishedSlug ? { publishedProjectSlug: publishedSlug } : {}),
          updatedAt: now,
        },
      }
    );

    await db.reviews.insertOne({
      submissionId: id,
      reviewerSub: request.authUser!.sub,
      decision: body.status,
      notes: body.notes,
      createdAt: now,
    });

    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "SUBMISSION_REVIEWED", "submission", id, {
      status: body.status,
      publishedSlug,
    });

    const updated = await db.submissions.findOne({ _id: id });
    return { submission: updated };
  });

  app.get("/api/v1/admin/users", { preHandler }, async () => {
    const items = await db.userProfiles.find({}).sort({ createdAt: -1 }).limit(200).toArray();
    return { items };
  });

  app.patch("/api/v1/admin/users/:userId/role", { preHandler }, async (request) => {
    const { userId } = z.object({ userId: z.string().min(1) }).parse(request.params);
    const { role } = z.object({ role: z.enum(["user", "admin"]) }).parse(request.body);
    if (userId === request.authUser!.sub && role !== "admin") {
      throw badRequest("Administrators cannot remove their own admin access.");
    }
    const res = await db.userProfiles.updateOne({ userId }, { $set: { role, updatedAt: new Date() } });
    if (res.matchedCount === 0) throw notFound("User profile not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "USER_ROLE_CHANGED", "user", userId, { role });
    return { userId, role };
  });

  app.get("/api/v1/admin/categories", { preHandler }, async () => {
    const items = await db.categories.find({}).sort({ order: 1, name: 1 }).toArray();
    return { items };
  });

  app.post("/api/v1/admin/categories", { preHandler }, async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        note: z.string().trim().min(2).max(120),
        glyph: z.string().trim().default("Other"),
        icon: z.string().trim().default("icon-blue"),
        description: z.string().trim().max(300).default(""),
        featured: z.boolean().default(false),
        order: z.number().int().default(50),
      })
      .parse(request.body);

    const now = new Date();
    const doc = {
      slug: slugify(body.name),
      ...body,
      createdAt: now,
      updatedAt: now,
    };
    await db.categories.updateOne({ slug: doc.slug }, { $set: doc }, { upsert: true });
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "CATEGORY_UPSERTED", "category", doc.slug);
    return reply.status(201).send({ category: doc });
  });

  app.delete("/api/v1/admin/categories/:slug", { preHandler }, async (request) => {
    const { slug } = z.object({ slug: z.string().min(1) }).parse(request.params);
    const res = await db.categories.deleteOne({ slug });
    if (res.deletedCount === 0) throw notFound("Category not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "CATEGORY_DELETED", "category", slug);
    return { deleted: true, slug };
  });

  app.get("/api/v1/admin/sources", { preHandler }, async () => {
    const [sources, rawQueue] = await Promise.all([
      db.discoverySources.find({}).sort({ createdAt: -1 }).toArray(),
      db.rawDiscoveryRecords.find({ reviewStatus: { $in: ["pending", "duplicate"] } }).sort({ ingestedAt: -1 }).limit(50).toArray(),
    ]);
    return { sources, rawQueue };
  });

  app.post("/api/v1/admin/sources", { preHandler }, async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2).max(100),
        provider: z.enum(["github", "gitlab", "codeberg", "awesome_list", "ecosystems", "devshelf", "hackernews", "rss", "curated"]),
        queryOrUrl: z.string().trim().min(2).max(400),
        defaultCategory: z.string().trim().min(2).max(80),
        enabled: z.boolean().default(true),
      })
      .parse(request.body);

    const now = new Date();
    const doc = {
      id: `src-${crypto.randomUUID().slice(0, 8)}`,
      ...body,
      status: (body.enabled ? "enabled" : "disabled") as "enabled" | "disabled",
      createdAt: now,
      updatedAt: now,
    };
    await db.discoverySources.insertOne(doc);
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "SOURCE_CREATED", "source", doc.id, body);
    return reply.status(201).send({ source: doc });
  });

  app.patch("/api/v1/admin/sources/:id", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z
      .object({
        enabled: z.boolean().optional(),
        status: z.enum(["enabled", "disabled", "paused"]).optional(),
      })
      .parse(request.body ?? {});

    const nextStatus = body.status ?? (body.enabled === false ? "disabled" : body.enabled === true ? "enabled" : undefined);
    const nextEnabled = body.enabled ?? (nextStatus ? nextStatus === "enabled" : undefined);

    const res = await db.discoverySources.updateOne(
      { id },
      {
        $set: {
          ...(nextEnabled !== undefined ? { enabled: nextEnabled } : {}),
          ...(nextStatus ? { status: nextStatus } : {}),
          updatedAt: new Date(),
        },
      }
    );
    if (res.matchedCount === 0) throw notFound("Discovery source not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "SOURCE_UPDATED", "source", id, body);
    return { id, status: nextStatus, enabled: nextEnabled };
  });

  app.post("/api/v1/admin/sources/:id/run", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const source = await db.discoverySources.findOne({ id });
    if (!source) throw notFound("Discovery source not found.");
    const result = await defaultDiscoveryOrchestrator.runSource(db, config, source, { jobType: "manual" });
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "SOURCE_RUN", "source", id, result);
    return { sourceId: id, ...result };
  });

  app.get("/api/v1/admin/discovery/candidates", { preHandler }, async (request) => {
    const { status } = z.object({ status: z.string().optional() }).parse(request.query ?? {});
    const filter = status ? { status: status as never } : {};
    const [candidates, jobs] = await Promise.all([
      db.discoveryCandidates.find(filter).sort({ updatedAt: -1 }).limit(80).toArray(),
      db.discoveryJobs.find({}).sort({ startedAt: -1 }).limit(30).toArray(),
    ]);
    return { candidates, jobs };
  });

  app.post("/api/v1/admin/discovery/candidates/:id/approve", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z.object({ category: z.string().optional() }).parse(request.body ?? {});
    const candidate = await db.discoveryCandidates.findOne({ id });
    if (!candidate) throw notFound("Discovery candidate not found.");
    const res = await VerificationPipelineService.promoteVerifiedCandidate(db, candidate, {
      approvedByAdmin: request.authUser!.sub,
      categoryOverride: body.category,
    });
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "CANDIDATE_APPROVED", "discovery_candidate", id, {
      slug: res.project?.slug,
      action: res.action,
    });
    return res;
  });

  app.post("/api/v1/admin/discovery/candidates/:id/reject", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z.object({ reason: z.string().max(400).default("Rejected during admin review.") }).parse(request.body ?? {});
    const res = await db.discoveryCandidates.updateOne(
      { id },
      { $set: { status: "REJECTED", rejectionReason: body.reason, updatedAt: new Date() } }
    );
    if (res.matchedCount === 0) throw notFound("Discovery candidate not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "CANDIDATE_REJECTED", "discovery_candidate", id, {
      reason: body.reason,
    });
    return { rejected: true, id };
  });

  app.post("/api/v1/admin/discovery/candidates/:id/reverify", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const candidate = await db.discoveryCandidates.findOne({ id });
    if (!candidate) throw notFound("Discovery candidate not found.");
    const updated = await VerificationPipelineService.verifyCandidate(db, config, candidate);
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "CANDIDATE_REVERIFIED", "discovery_candidate", id, {
      status: updated.status,
      confidenceScore: updated.confidenceScore,
    });
    return { candidate: updated };
  });

  app.post("/api/v1/admin/discovery-records/:id/approve", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z.object({ category: z.string().optional() }).parse(request.body ?? {});
    const project = await approveRawDiscoveryRecord(db, id, request.authUser!.sub, body.category);
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "RAW_RECORD_APPROVED", "discovery_record", id, {
      slug: project.slug,
    });
    return { project };
  });

  app.post("/api/v1/admin/discovery-records/:id/reject", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    await db.rawDiscoveryRecords.updateOne({ id }, { $set: { reviewStatus: "rejected" } });
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "RAW_RECORD_REJECTED", "discovery_record", id);
    return { rejected: true, id };
  });

  app.get("/api/v1/admin/analytics", { preHandler }, async () => {
    const [topProjects, topSearches, eventsByType] = await Promise.all([
      db.projects
        .find({ status: "published" }, { projection: { slug: 1, name: 1, category: 1, metrics: 1 } })
        .sort({ "metrics.trendScoreDaily": -1 })
        .limit(15)
        .toArray(),
      db.searchAnalytics
        .aggregate<{ _id: string; count: number; avgResults: number }>([
          { $group: { _id: "$normalizedQuery", count: { $sum: 1 }, avgResults: { $avg: "$resultCount" } } },
          { $sort: { count: -1 } },
          { $limit: 15 },
        ])
        .toArray(),
      db.discoveryEvents
        .aggregate<{ _id: string; count: number }>([
          { $group: { _id: "$eventType", count: { $sum: 1 } } },
        ])
        .toArray(),
    ]);

    return { topProjects, topSearches, eventsByType };
  });

  app.get("/api/v1/admin/audit-logs", { preHandler }, async () => {
    const items = await db.auditLogs.find({}).sort({ createdAt: -1 }).limit(150).toArray();
    return { items };
  });

  app.get("/api/v1/admin/ip-logs", { preHandler }, async (request) => {
    const query = z
      .object({
        ip: z.string().trim().max(64).optional(),
        userId: z.string().trim().max(120).optional(),
        event: z.string().trim().max(60).optional(),
        limit: z.coerce.number().int().min(1).max(300).default(100),
      })
      .parse(request.query ?? {});

    const filter: Record<string, unknown> = {};
    if (query.ip) filter.ip = query.ip;
    if (query.userId) filter.userId = query.userId;
    if (query.event) filter.event = query.event;

    const items = await db.ipLogs.find(filter).sort({ createdAt: -1 }).limit(query.limit).toArray();
    return { items };
  });

  app.get("/api/v1/admin/reports", { preHandler }, async () => {
    const items = await db.listingReports.find({}).sort({ createdAt: -1 }).limit(150).toArray();
    return { items };
  });

  app.patch("/api/v1/admin/reports/:id", { preHandler }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const { status } = z.object({ status: z.enum(["open", "resolved", "dismissed"]) }).parse(request.body);
    const res = await db.listingReports.updateOne({ id }, { $set: { status, updatedAt: new Date() } });
    if (res.matchedCount === 0) throw notFound("Report not found.");
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "REPORT_STATUS_UPDATED", "report", id, { status });
    return { id, status };
  });

  app.get("/api/v1/admin/intelligence/overview", { preHandler }, async () => {
    const model = getDiscoveryModel();
    const [recentVerifications, recentChanges] = await Promise.all([
      db.projectVerifications.find({}).sort({ checkedAt: -1 }).limit(15).toArray(),
      db.projectChangeHistory.find({}).sort({ recordedAt: -1 }).limit(15).toArray(),
    ]);
    return {
      model: {
        name: model.weights.modelName,
        trainedAt: model.weights.trainedAt,
        corpusSize: model.weights.corpusSize,
        vocabSize: model.weights.vocabSize,
        evalMetrics: model.weights.evalMetrics,
      },
      providers: ModelProviderService.listProviders(config),
      connectors: defaultConnectorRegistry.listMetadata(),
      recentVerifications,
      recentChanges,
    };
  });

  app.get("/api/v1/admin/intelligence/jobs", { preHandler }, async () => {
    const jobs = await db.discoveryJobs.find({}).sort({ startedAt: -1 }).limit(50).toArray();
    return { jobs };
  });

  app.post("/api/v1/admin/intelligence/verify/:slug", { preHandler }, async (request) => {
    const { slug } = z.object({ slug: z.string().min(1) }).parse(request.params);
    const project = await db.projects.findOne({ slug });
    if (!project) throw notFound("Project not found.");
    const report = await ProjectVerificationService.verifyProject(db, config, project);
    await writeAuditLog(db, request.authUser!.sub, request.authUser!.email, "INTELLIGENCE_VERIFICATION_RUN", "project", slug, {
      conflicts: report.conflicts.length,
      brokenLinks: report.brokenLinks.length,
    });
    return { report };
  });
}
