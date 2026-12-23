import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { forbidden, notFound } from "../../utils/errors.js";

const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).default(""),
});

const updateCollectionSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(400).optional(),
});

export function registerCollectionRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.get("/api/v1/collections", { preHandler: requireAuth as never }, async (request) => {
    const items = await db.collections
      .find({ userId: request.authUser!.sub })
      .sort({ updatedAt: -1 })
      .toArray();
    return { items };
  });

  app.post("/api/v1/collections", { preHandler: requireAuth as never }, async (request, reply) => {
    const body = createCollectionSchema.parse(request.body);
    const now = new Date();
    const doc = {
      id: crypto.randomUUID(),
      userId: request.authUser!.sub,
      name: body.name,
      description: body.description,
      projectSlugs: [] as string[],
      createdAt: now,
      updatedAt: now,
    };
    await db.collections.insertOne(doc);
    return reply.status(201).send({ collection: doc });
  });

  app.get("/api/v1/collections/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const col = await db.collections.findOne({ id });
    if (!col) throw notFound("Collection not found.");
    if (col.userId !== request.authUser!.sub) throw forbidden("Collection access denied.");
    const projects = col.projectSlugs.length
      ? await db.projects.find({ slug: { $in: col.projectSlugs }, status: "published" }).toArray()
      : [];
    return { collection: col, projects };
  });

  app.patch("/api/v1/collections/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = updateCollectionSchema.parse(request.body);
    const col = await db.collections.findOne({ id });
    if (!col) throw notFound("Collection not found.");
    if (col.userId !== request.authUser!.sub) throw forbidden("Collection access denied.");

    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (body.name !== undefined) update.name = body.name;
    if (body.description !== undefined) update.description = body.description;

    await db.collections.updateOne({ id, userId: request.authUser!.sub }, { $set: update });
    const updated = await db.collections.findOne({ id });
    return { collection: updated };
  });

  app.delete("/api/v1/collections/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const col = await db.collections.findOne({ id });
    if (!col) throw notFound("Collection not found.");
    if (col.userId !== request.authUser!.sub) throw forbidden("Collection access denied.");
    await db.collections.deleteOne({ id, userId: request.authUser!.sub });
    return { deleted: true, id };
  });

  app.post("/api/v1/collections/:id/projects", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const { projectSlug } = z.object({ projectSlug: z.string().min(1).max(120) }).parse(request.body);
    const col = await db.collections.findOne({ id });
    if (!col) throw notFound("Collection not found.");
    if (col.userId !== request.authUser!.sub) throw forbidden("Collection access denied.");
    const proj = await db.projects.findOne({ slug: projectSlug, status: "published" });
    if (!proj) throw notFound("Project not found.");

    await db.collections.updateOne(
      { id, userId: request.authUser!.sub },
      { $addToSet: { projectSlugs: projectSlug }, $set: { updatedAt: new Date() } }
    );
    const updated = await db.collections.findOne({ id });
    return { collection: updated };
  });

  app.delete("/api/v1/collections/:id/projects/:slug", { preHandler: requireAuth as never }, async (request) => {
    const { id, slug } = z.object({ id: z.string().min(1), slug: z.string().min(1) }).parse(request.params);
    const col = await db.collections.findOne({ id });
    if (!col) throw notFound("Collection not found.");
    if (col.userId !== request.authUser!.sub) throw forbidden("Collection access denied.");
    await db.collections.updateOne(
      { id, userId: request.authUser!.sub },
      { $pull: { projectSlugs: slug }, $set: { updatedAt: new Date() } }
    );
    const updated = await db.collections.findOne({ id });
    return { collection: updated };
  });
}
