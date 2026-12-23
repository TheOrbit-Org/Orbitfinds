import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import { RecommendationService, type RecommendationMode } from "../../intelligence/ranking/recommendation.service.js";
import { notFound } from "../../utils/errors.js";
import { executeUniversalSearch } from "../search/search.service.js";

export function registerProjectRoutes(app: FastifyInstance, db: DatabaseContext, config: AppConfig): void {
  app.get("/api/v1/projects", async (request) => {
    const query = request.query as Record<string, string | undefined>;
    return executeUniversalSearch(db, config, query);
  });

  app.get("/api/v1/projects/:slug", async (request) => {
    const { slug } = z.object({ slug: z.string().min(1).max(120) }).parse(request.params);
    const { mode } = z
      .object({
        mode: z.enum(["similar", "alternatives", "lightweight", "self_hosted", "free"]).optional(),
      })
      .parse(request.query ?? {});

    const project = await db.projects.findOne({ slug, status: "published" });
    if (!project) {
      throw notFound("Project not found.");
    }

    const [relatedRecs, altRecs] = await Promise.all([
      RecommendationService.recommend(db, project, "similar", 4),
      RecommendationService.recommend(db, project, (mode || "alternatives") as RecommendationMode, 4),
    ]);

    return {
      project,
      related: relatedRecs.map((r) => r.project),
      alternatives: altRecs.map((r) => r.project),
    };
  });
}
