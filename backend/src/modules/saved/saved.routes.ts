import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { notFound } from "../../utils/errors.js";

export function registerSavedRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.get("/api/v1/saved", { preHandler: requireAuth as never }, async (request) => {
    const q = typeof (request.query as Record<string, unknown>)?.q === "string"
      ? String((request.query as Record<string, unknown>).q).trim().toLowerCase()
      : "";

    const saved = await db.savedProjects
      .find({ userId: request.authUser!.sub })
      .sort({ createdAt: -1 })
      .toArray();

    const slugs = saved.map((s) => s.projectSlug);
    const projects = slugs.length
      ? await db.projects.find({ slug: { $in: slugs }, status: "published" }).toArray()
      : [];

    const filtered = q
      ? projects.filter((p) =>
          [p.name, p.shortDescription, p.category, ...p.tags, ...p.technologies]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : projects;

    return { items: filtered, savedSlugs: slugs };
  });

  app.post("/api/v1/saved/:slug", { preHandler: requireAuth as never }, async (request, reply) => {
    const { slug } = z.object({ slug: z.string().min(1).max(120) }).parse(request.params);
    const project = await db.projects.findOne({ slug, status: "published" });
    if (!project) throw notFound("Project not found.");

    const res = await db.savedProjects.updateOne(
      { userId: request.authUser!.sub, projectSlug: slug },
      { $setOnInsert: { userId: request.authUser!.sub, projectSlug: slug, createdAt: new Date() } },
      { upsert: true }
    );
    if (res.upsertedCount > 0) {
      await db.projects.updateOne({ slug }, { $inc: { "metrics.saves": 1 } });
    }
    return reply.status(201).send({ saved: true, slug });
  });

  app.delete("/api/v1/saved/:slug", { preHandler: requireAuth as never }, async (request) => {
    const { slug } = z.object({ slug: z.string().min(1).max(120) }).parse(request.params);
    const res = await db.savedProjects.deleteOne({ userId: request.authUser!.sub, projectSlug: slug });
    if (res.deletedCount > 0) {
      await db.projects.updateOne({ slug, "metrics.saves": { $gt: 0 } }, { $inc: { "metrics.saves": -1 } });
    }
    return { saved: false, slug };
  });
}
