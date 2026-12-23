import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { sanitizeUntrustedText } from "../../intelligence/core/security-guard.js";
import { badRequest } from "../../utils/errors.js";

const reportSchema = z.object({
  projectSlug: z.string().trim().max(120).optional(),
  kind: z.enum(["incorrect_listing", "abandoned", "broken_link", "contact"]).default("incorrect_listing"),
  email: z.string().trim().email().max(200).optional().or(z.literal("")),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(3000),
});

export function registerReportRoutes(app: FastifyInstance, db: DatabaseContext): void {
  app.post(
    "/api/v1/reports",
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: "1 minute",
        },
      },
    },
    async (request, reply) => {
      const body = reportSchema.parse(request.body);
      const cleanSubject = sanitizeUntrustedText(body.subject, 160).text;
      const cleanMessage = sanitizeUntrustedText(body.message, 3000).text;
      if (cleanSubject.length < 3 || cleanMessage.length < 10) {
        throw badRequest("Report content contains disallowed markup or is too short.");
      }
      const now = new Date();
      const doc = {
        id: crypto.randomUUID(),
        projectSlug: body.projectSlug || undefined,
        kind: body.kind,
        email: body.email || request.authUser?.email || undefined,
        subject: cleanSubject,
        message: cleanMessage,
        reporterSub: request.authUser?.sub,
        status: "open" as const,
        createdAt: now,
        updatedAt: now,
      };
      await db.listingReports.insertOne(doc);
      return reply.status(201).send({
        report: {
          id: doc.id,
          projectSlug: doc.projectSlug,
          kind: doc.kind,
          subject: doc.subject,
          status: doc.status,
          createdAt: doc.createdAt,
        },
      });
    }
  );
}
