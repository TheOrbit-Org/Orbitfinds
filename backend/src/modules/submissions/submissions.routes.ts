import type { FastifyInstance } from "fastify";
import { ObjectId } from "mongodb";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import type { SubmissionDocument } from "../../database/schemas.js";
import { sanitizeUntrustedText } from "../../intelligence/core/security-guard.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { normalizeUrlKey, slugify } from "../../utils/slug.js";
import { assertSafeOutboundUrl, validateExternalHttpUrl } from "../../utils/ssrf.js";

const createSubmissionSchema = z.object({
  projectName: z.string().trim().min(2).max(120),
  shortDescription: z.string().trim().min(10).max(260),
  fullDescription: z.string().trim().min(20).max(5000),
  repositoryUrl: z.string().trim().optional().or(z.literal("")),
  websiteUrl: z.string().trim().optional().or(z.literal("")),
  documentationUrl: z.string().trim().optional().or(z.literal("")),
  category: z.string().trim().min(2).max(80),
  type: z.enum(["OSS", "AI", "API", "Tool", "Service", "Extension"]).default("OSS"),
  technologies: z.array(z.string().trim().min(1).max(50)).max(15).default([]),
  languages: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  licence: z.string().trim().min(1).max(60).default("MIT"),
  pricing: z.enum(["Free", "Freemium", "Paid"]).default("Free"),
  hosting: z.array(z.enum(["Cloud", "Self-hosted", "Local"])).min(1).default(["Self-hosted"]),
  platforms: z.array(z.string().trim().min(1).max(40)).min(1).default(["Web"]),
  screenshots: z.array(z.string().trim()).max(6).default([]),
});

export function registerSubmissionRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.post(
    "/api/v1/submissions/precheck",
    {
      preHandler: requireAuth as never,
      config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
    },
    async (request) => {
    const body = z
      .object({
        projectName: z.string().trim().optional(),
        repositoryUrl: z.string().trim().optional(),
        websiteUrl: z.string().trim().optional(),
      })
      .parse(request.body ?? {});

    const warnings: string[] = [];
    const safeUrls: { repositoryValid: boolean; websiteValid: boolean } = {
      repositoryValid: true,
      websiteValid: true,
    };

    if (body.repositoryUrl) {
      try {
        await assertSafeOutboundUrl(body.repositoryUrl);
      } catch (err) {
        safeUrls.repositoryValid = false;
        warnings.push(err instanceof Error ? err.message : "Invalid repository URL.");
      }
    }

    if (body.websiteUrl) {
      try {
        await assertSafeOutboundUrl(body.websiteUrl);
      } catch (err) {
        safeUrls.websiteValid = false;
        warnings.push(err instanceof Error ? err.message : "Invalid website URL.");
      }
    }

    const normRepo = normalizeUrlKey(body.repositoryUrl);
    const normWeb = normalizeUrlKey(body.websiteUrl);
    const candidateSlug = body.projectName ? slugify(body.projectName) : "";

    const orClauses: Array<Record<string, unknown>> = [];
    if (normRepo) orClauses.push({ normalizedRepoKey: normRepo });
    if (normWeb) orClauses.push({ normalizedWebsiteKey: normWeb });
    if (candidateSlug) orClauses.push({ slug: candidateSlug });

    const duplicate = orClauses.length
      ? await db.projects.findOne({ $or: orClauses }, { projection: { slug: 1, name: 1 } })
      : null;

    return {
      ok: safeUrls.repositoryValid && safeUrls.websiteValid,
      safeUrls,
      duplicate: duplicate ? { slug: duplicate.slug, name: duplicate.name } : null,
      warnings,
    };
  });

  app.post(
    "/api/v1/submissions",
    {
      preHandler: requireAuth as never,
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
    },
    async (request, reply) => {
      const body = createSubmissionSchema.parse(request.body);
      if (body.repositoryUrl) validateExternalHttpUrl(body.repositoryUrl);
      if (body.websiteUrl) validateExternalHttpUrl(body.websiteUrl);
      if (body.documentationUrl) validateExternalHttpUrl(body.documentationUrl);
      for (const shot of body.screenshots) {
        if (shot) validateExternalHttpUrl(shot);
      }

      const cleanName = sanitizeUntrustedText(body.projectName, 200).text;
      const cleanShort = sanitizeUntrustedText(body.shortDescription, 400).text;
      const cleanFull = sanitizeUntrustedText(body.fullDescription, 5000).text;
      if (cleanName.length < 2 || cleanShort.length < 10 || cleanFull.length < 20) {
        throw badRequest("Submission text contains disallowed markup or is too short after sanitization.");
      }

      const now = new Date();
      const doc: SubmissionDocument = {
        _id: new ObjectId().toHexString(),
        userId: request.authUser!.sub,
        userEmail: request.authUser!.email,
        userName: request.authUser!.name,
        projectName: cleanName,
        slug: slugify(cleanName),
        shortDescription: cleanShort,
        fullDescription: cleanFull,
        repositoryUrl: body.repositoryUrl || undefined,
        websiteUrl: body.websiteUrl || undefined,
        documentationUrl: body.documentationUrl || undefined,
        category: sanitizeUntrustedText(body.category, 100).text,
        type: body.type,
        technologies: body.technologies.map((t) => sanitizeUntrustedText(t, 60).text).filter(Boolean),
        languages: body.languages.map((l) => sanitizeUntrustedText(l, 50).text).filter(Boolean),
        licence: sanitizeUntrustedText(body.licence, 80).text || "MIT",
        pricing: body.pricing,
        hosting: body.hosting,
        platforms: body.platforms.map((p) => sanitizeUntrustedText(p, 50).text).filter(Boolean),
        screenshots: body.screenshots.filter(Boolean),
        status: "submitted",
        createdAt: now,
        updatedAt: now,
      };

      await db.submissions.insertOne(doc);
      return reply.status(201).send({ submission: doc });
    }
  );

  app.get("/api/v1/submissions/mine", { preHandler: requireAuth as never }, async (request) => {
    const items = await db.submissions
      .find({ userId: request.authUser!.sub })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return { items };
  });

  app.get("/api/v1/submissions/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const submission = await db.submissions.findOne({ _id: id });
    if (!submission) throw notFound("Submission not found.");
    if (submission.userId !== request.authUser!.sub && request.authUser!.role !== "admin") {
      throw forbidden("You do not have access to this submission.");
    }
    const reviews = await db.reviews.find({ submissionId: id }).sort({ createdAt: -1 }).toArray();
    return { submission, reviews };
  });

  app.patch("/api/v1/submissions/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const submission = await db.submissions.findOne({ _id: id });
    if (!submission) throw notFound("Submission not found.");
    if (submission.userId !== request.authUser!.sub) {
      throw forbidden("Only the submission owner can edit this submission.");
    }
    if (submission.status === "approved" || submission.status === "rejected") {
      throw badRequest("Finalized submissions cannot be edited.");
    }

    const body = createSubmissionSchema.partial().parse(request.body ?? {});
    if (body.repositoryUrl) validateExternalHttpUrl(body.repositoryUrl);
    if (body.websiteUrl) validateExternalHttpUrl(body.websiteUrl);
    if (body.documentationUrl) validateExternalHttpUrl(body.documentationUrl);
    if (body.screenshots) {
      for (const shot of body.screenshots) {
        if (shot) validateExternalHttpUrl(shot);
      }
    }

    const cleanShort = body.shortDescription !== undefined ? sanitizeUntrustedText(body.shortDescription, 400).text : undefined;
    const cleanFull = body.fullDescription !== undefined ? sanitizeUntrustedText(body.fullDescription, 5000).text : undefined;
    if (cleanShort !== undefined && cleanShort.length < 10) {
      throw badRequest("Short description must be at least 10 characters.");
    }
    if (cleanFull !== undefined && cleanFull.length < 20) {
      throw badRequest("Full description must be at least 20 characters.");
    }

    const now = new Date();
    const nextStatus = submission.status === "additional_info_required" ? "submitted" : submission.status;
    await db.submissions.updateOne(
      { _id: id, userId: request.authUser!.sub },
      {
        $set: {
          ...(cleanShort !== undefined ? { shortDescription: cleanShort } : {}),
          ...(cleanFull !== undefined ? { fullDescription: cleanFull } : {}),
          ...(body.repositoryUrl !== undefined ? { repositoryUrl: body.repositoryUrl || undefined } : {}),
          ...(body.websiteUrl !== undefined ? { websiteUrl: body.websiteUrl || undefined } : {}),
          ...(body.documentationUrl !== undefined ? { documentationUrl: body.documentationUrl || undefined } : {}),
          ...(body.licence !== undefined ? { licence: sanitizeUntrustedText(body.licence, 80).text } : {}),
          status: nextStatus,
          updatedAt: now,
        },
      }
    );
    const updated = await db.submissions.findOne({ _id: id });
    return { submission: updated };
  });
}
