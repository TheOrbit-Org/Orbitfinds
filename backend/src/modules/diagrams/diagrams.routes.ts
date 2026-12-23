import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { forbidden, notFound } from "../../utils/errors.js";

const nodeSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.string().max(40).optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  data: z.object({
    label: z.string().min(1).max(120),
    kind: z.string().max(60).optional(),
    projectSlug: z.string().max(120).optional(),
    notes: z.string().max(500).optional(),
  }),
});

const edgeSchema = z.object({
  id: z.string().min(1).max(80),
  source: z.string().min(1).max(80),
  target: z.string().min(1).max(80),
  label: z.string().max(80).optional(),
});

const diagramSchema = z.object({
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(500).default(""),
  nodes: z.array(nodeSchema).max(120).default([]),
  edges: z.array(edgeSchema).max(240).default([]),
});

export function registerDiagramRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.get("/api/v1/diagrams", { preHandler: requireAuth as never }, async (request) => {
    const items = await db.diagrams
      .find({ userId: request.authUser!.sub })
      .sort({ updatedAt: -1 })
      .toArray();
    return { items };
  });

  app.post("/api/v1/diagrams", { preHandler: requireAuth as never }, async (request, reply) => {
    const body = diagramSchema.parse(request.body);
    const now = new Date();
    const defaultNodes = body.nodes.length
      ? body.nodes
      : [
          {
            id: "node-1",
            position: { x: 120, y: 120 },
            data: { label: "Edge Proxy (Caddy)", kind: "Networking" },
          },
          {
            id: "node-2",
            position: { x: 420, y: 120 },
            data: { label: "App Service", kind: "Compute" },
          },
        ];
    const defaultEdges = body.edges.length
      ? body.edges
      : [{ id: "edge-1-2", source: "node-1", target: "node-2", label: "HTTPS" }];

    const doc = {
      id: crypto.randomUUID(),
      userId: request.authUser!.sub,
      name: body.name,
      description: body.description,
      nodes: defaultNodes,
      edges: defaultEdges,
      createdAt: now,
      updatedAt: now,
    };
    await db.diagrams.insertOne(doc);
    return reply.status(201).send({ diagram: doc });
  });

  app.get("/api/v1/diagrams/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const diagram = await db.diagrams.findOne({ id });
    if (!diagram) throw notFound("Diagram not found.");
    if (diagram.userId !== request.authUser!.sub) throw forbidden("Diagram access denied.");
    return { diagram };
  });

  app.patch("/api/v1/diagrams/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = diagramSchema.partial().parse(request.body);
    const diagram = await db.diagrams.findOne({ id });
    if (!diagram) throw notFound("Diagram not found.");
    if (diagram.userId !== request.authUser!.sub) throw forbidden("Diagram access denied.");

    await db.diagrams.updateOne(
      { id, userId: request.authUser!.sub },
      { $set: { ...body, updatedAt: new Date() } }
    );
    const updated = await db.diagrams.findOne({ id });
    return { diagram: updated };
  });

  app.delete("/api/v1/diagrams/:id", { preHandler: requireAuth as never }, async (request) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const diagram = await db.diagrams.findOne({ id });
    if (!diagram) throw notFound("Diagram not found.");
    if (diagram.userId !== request.authUser!.sub) throw forbidden("Diagram access denied.");
    await db.diagrams.deleteOne({ id, userId: request.authUser!.sub });
    return { deleted: true, id };
  });
}
