import type { FastifyReply, FastifyRequest } from "fastify";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { AppConfig } from "../config/env.js";
import type { DatabaseContext } from "../database/mongo.js";
import { computeDeviceHash } from "../modules/auth/central-auth.routes.js";
import { forbidden, unauthorized } from "../utils/errors.js";
import { extractClientIp } from "../utils/ip-log.js";

export interface AuthenticatedUser {
  sub: string;
  email?: string;
  name?: string;
  role: "user" | "admin";
  sid?: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
  }
}

export type TokenVerifierFn = (token: string) => Promise<JWTPayload>;

export function createOrbitTokenVerifier(config: AppConfig): TokenVerifierFn {
  const jwks = createRemoteJWKSet(new URL(config.orbitAuthJwksUri));
  const issuers = config.orbitAuthIssuer
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  const issuerOption = issuers.length === 1 ? issuers[0] : issuers;
  return async (token: string) => {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: issuerOption,
      clockTolerance: 60,
    });
    if (payload.aud && config.orbitAuthAudience) {
      const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
      if (!audList.includes(config.orbitAuthAudience)) {
        throw unauthorized("Token audience mismatch.");
      }
    }
    return payload;
  };
}

export function createAuthMiddleware(
  config: AppConfig,
  db: DatabaseContext,
  customVerifier?: TokenVerifierFn
) {
  const verifyToken = customVerifier ?? createOrbitTokenVerifier(config);

  async function resolveUser(request: FastifyRequest): Promise<AuthenticatedUser | undefined> {
    if (request.authUser) return request.authUser;
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return undefined;
    }
    const token = authHeader.slice(7).trim();
    if (!token) return undefined;

    let payload: JWTPayload;
    try {
      payload = await verifyToken(token);
    } catch (err) {
      const code = (err as { code?: string })?.code || "JWT_VERIFY_ERROR";
      const message = err instanceof Error ? err.message : "unknown";
      request.log.warn({ jwtErrorCode: code, jwtErrorMessage: message }, "Orbit access token verification failed");
      throw unauthorized("Invalid or expired Orbit access token.");
    }

    const sub = typeof payload.sub === "string" ? payload.sub : "";
    if (!sub) {
      throw unauthorized("Token missing subject claim.");
    }

    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : undefined;
    const name = typeof payload.name === "string" ? payload.name : undefined;
    const sid = typeof payload.orbit_sid === "string" ? payload.orbit_sid : undefined;

    const existingProfile = await db.userProfiles.findOne({ userId: sub });
    const isEnvAdmin =
      config.adminUserSubs.includes(sub) ||
      (email ? config.adminEmails.includes(email) : false);

    let role: "user" | "admin" = existingProfile?.role ?? (isEnvAdmin ? "admin" : "user");
    if (isEnvAdmin && role !== "admin") {
      role = "admin";
    }

    const deviceHash = computeDeviceHash(request, config);
    const clientIp = extractClientIp(request);
    if (!existingProfile) {
      const now = new Date();
      await db.userProfiles.updateOne(
        { userId: sub },
        {
          $setOnInsert: {
            userId: sub,
            email,
            displayName: name,
            role,
            preferences: {
              defaultView: "grid",
              preferredCategories: [],
              emailDigest: false,
            },
            lastDeviceHash: deviceHash,
            lastIp: clientIp,
            lastSeenAt: now,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    } else if (existingProfile.lastDeviceHash !== deviceHash || existingProfile.lastIp !== clientIp) {
      await db.userProfiles.updateOne(
        { userId: sub },
        { $set: { lastDeviceHash: deviceHash, lastIp: clientIp, lastSeenAt: new Date(), updatedAt: new Date() } }
      );
    }

    const user: AuthenticatedUser = { sub, email, name, role, sid };
    request.authUser = user;
    return user;
  }

  async function optionalAuth(request: FastifyRequest): Promise<void> {
    try {
      await resolveUser(request);
    } catch {
      // Optional auth ignores invalid bearer headers on public routes
    }
  }

  async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const user = await resolveUser(request);
    if (!user) {
      throw unauthorized("Authentication with Orbit Central Auth is required.");
    }
  }

  async function requireAdmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const user = await resolveUser(request);
    if (!user) {
      throw unauthorized("Authentication required.");
    }
    if (user.role !== "admin") {
      throw forbidden("Administrator privileges are required.");
    }
  }

  return { optionalAuth, requireAuth, requireAdmin };
}
