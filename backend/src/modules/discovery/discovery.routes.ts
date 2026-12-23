import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import { forbidden } from "../../utils/errors.js";
import { verifyWebhookSignature } from "../../utils/webhook.js";
import { runDiscoverySource } from "./discovery.service.js";

export function registerDiscoveryRoutes(app: FastifyInstance, db: DatabaseContext, config: AppConfig): void {
  app.post("/api/v1/discovery/webhook/trigger", async (request) => {
    const sig = request.headers["x-orbit-signature"] as string | undefined;
    const ts = request.headers["x-orbit-timestamp"] as string | undefined;
    const rawBody = JSON.stringify(request.body ?? {});
    const check = verifyWebhookSignature(rawBody, sig, ts, config.webhookHmacSecret);
    if (!check.valid) {
      throw forbidden(check.reason || "Invalid webhook signature.");
    }

    const body = z.object({ sourceId: z.string().optional() }).parse(request.body ?? {});
    const query = body.sourceId ? { id: body.sourceId, enabled: true } : { enabled: true };
    const sources = await db.discoverySources.find(query).toArray();

    const summary = [];
    for (const src of sources) {
      const res = await runDiscoverySource(db, config, src);
      summary.push({ sourceId: src.id, ...res });
    }
    return { triggered: true, results: summary };
  });
}
