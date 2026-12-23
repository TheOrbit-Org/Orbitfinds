import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../src/server.js";

let appPromise: Promise<FastifyInstance> | null = null;

function getApp(): Promise<FastifyInstance> {
  if (!appPromise) {
    appPromise = buildServer({ autoSeed: false })
      .then(async ({ app }: { app: FastifyInstance }) => {
        await app.ready();
        return app;
      })
      .catch((err: unknown) => {
        appPromise = null;
        throw err;
      });
  }
  return appPromise!;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (!req.url || req.url === "/api/index" || req.url === "/api/index/") {
      req.url = "/";
    } else if (req.url.startsWith("/api/index?")) {
      req.url = `/${req.url.slice("/api/index".length)}`;
    }
    const app = await getApp();
    app.server.emit("request", req, res);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: {
          code: "SERVER_INIT_ERROR",
          message: err instanceof Error ? err.message : "Backend initialization failed.",
        },
      })
    );
  }
}
