import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import { sanitizeUntrustedText } from "../../intelligence/core/security-guard.js";
import { executeUniversalSearch, getSearchSuggestions } from "./search.service.js";

const searchQuerySchema = z.object({
  q: z.string().max(240).optional(),
  type: z.string().max(40).optional(),
  category: z.string().max(80).optional(),
  technology: z.string().max(80).optional(),
  language: z.string().max(60).optional(),
  licence: z.string().max(60).optional(),
  pricing: z.string().max(40).optional(),
  hosting: z.string().max(40).optional(),
  platform: z.string().max(40).optional(),
  maintenance: z.string().max(40).optional(),
  source: z.string().max(40).optional(),
  verification: z.string().max(40).optional(),
  sort: z.string().max(40).optional(),
  live: z.string().max(10).optional(),
  page: z.coerce.number().int().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
});

const clickFeedbackSchema = z.object({
  query: z.string().trim().min(1).max(200),
  clickedSlug: z.string().trim().min(1).max(140),
});

export function registerSearchRoutes(app: FastifyInstance, db: DatabaseContext, config: AppConfig): void {
  app.get(
    "/api/v1/search",
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: "1 minute",
        },
      },
    },
    async (request) => {
      const parsed = searchQuerySchema.parse(request.query);
      return executeUniversalSearch(db, config, parsed);
    }
  );

  app.get(
    "/api/v1/search/suggestions",
    {
      config: {
        rateLimit: {
          max: 120,
          timeWindow: "1 minute",
        },
      },
    },
    async (request) => {
      const q = typeof (request.query as Record<string, unknown>)?.q === "string"
        ? String((request.query as Record<string, unknown>).q).slice(0, 120)
        : "";
      return getSearchSuggestions(db, q);
    }
  );

  // Anonymized click feedback (no IP, no userId, sanitized query only)
  app.post(
    "/api/v1/search/click",
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: "1 minute",
        },
      },
    },
    async (request, reply) => {
      const body = clickFeedbackSchema.parse(request.body);
      const cleanQuery = sanitizeUntrustedText(body.query, 200).text.toLowerCase();
      if (!cleanQuery) return reply.status(204).send();
      await db.catalogDb.collection("search_feedback_logs").insertOne({
        query: cleanQuery,
        clickedSlug: body.clickedSlug,
        createdAt: new Date(),
      });
      return reply.status(201).send({ recorded: true });
    }
  );
}
