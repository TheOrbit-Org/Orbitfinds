import type { FastifyRequest } from "fastify";
import type { AppConfig } from "../config/env.js";
import type { DatabaseContext } from "../database/mongo.js";
import { computeDeviceHash } from "../modules/auth/central-auth.routes.js";

export function extractClientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  if (typeof request.headers["x-real-ip"] === "string" && request.headers["x-real-ip"].trim()) {
    return request.headers["x-real-ip"].trim().slice(0, 64);
  }
  return (request.ip || "unknown").slice(0, 64);
}

export async function recordIpAccessLog(
  db: DatabaseContext,
  config: AppConfig,
  request: FastifyRequest,
  event: string,
  options: {
    userId?: string;
    userEmail?: string;
    statusCode?: number;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<void> {
  try {
    const uaRaw = request.headers["user-agent"];
    const userAgent = typeof uaRaw === "string" ? uaRaw.slice(0, 240) : undefined;
    const rawUrl = request.url || "/";
    const pathOnly = rawUrl.split("?")[0].slice(0, 180);

    await db.ipLogs.insertOne({
      ip: extractClientIp(request),
      userAgent,
      deviceHash: computeDeviceHash(request, config),
      method: request.method,
      path: pathOnly,
      statusCode: options.statusCode,
      event,
      userId: options.userId ?? request.authUser?.sub,
      userEmail: options.userEmail ?? request.authUser?.email,
      metadata: options.metadata,
      createdAt: new Date(),
    });
  } catch {
    // Logging should never break user-facing requests
  }
}
