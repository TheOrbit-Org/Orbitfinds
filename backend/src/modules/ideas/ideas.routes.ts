import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { forbidden, notFound } from "../../utils/errors.js";

const ideaSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(1000).default(""),
  notes: z.string().trim().max(6000).default(""),
  linkedProjectSlugs: z.array(z.string().trim().max(120)).max(20).default([]),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
});

export function registerIdeaRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.get("/api/v1/ideas", { preHandler: requireAuth as never }, async (request) => {
    const items = await db.userIdeas
      .find({ userId: request.authUser!.sub })
      .sort({ updatedAt: -1 })
      .toArray();
    return { items };
  });

  app.post("/api/v1/ideas", { preHandler: requireAuth as never }, async (request, reply) => {
    const body = ideaSchema.parse(request.body);
    const now = new Date();
    const doc = {
      id: crypto.randomUUID(),
      userId: request.authUser!.sub,
      ...body,
      createdAt: now,
      updatedAt: now,
    };
    await db.userIdeas.insertOne(doc);
    return reply.status(201).send({ idea: doc });
  });

  app.patch("/api/v1/ideas/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = ideaSchema.partial().parse(request.body);
    const existing = await db.userIdeas.findOne({ id });
    if (!existing) throw notFound("Idea not found.");
    if (existing.userId !== request.authUser!.sub) throw forbidden("Idea access denied.");

    await db.userIdeas.updateOne(
      { id, userId: request.authUser!.sub },
      { $set: { ...body, updatedAt: new Date() } }
    );
    const updated = await db.userIdeas.findOne({ id });
    return { idea: updated };
  });

  app.delete("/api/v1/ideas/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const existing = await db.userIdeas.findOne({ id });
    if (!existing) throw notFound("Idea not found.");
    if (existing.userId !== request.authUser!.sub) throw forbidden("Idea access denied.");
    await db.userIdeas.deleteOne({ id, userId: request.authUser!.sub });
    return { deleted: true, id };
  });
}
