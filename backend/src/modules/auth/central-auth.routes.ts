import crypto from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import { AppError, badRequest } from "../../utils/errors.js";
import { extractClientIp, recordIpAccessLog } from "../../utils/ip-log.js";

const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(200),
  redirectUri: z.string().trim().url().optional(),
  tx: z.string().trim().max(200).optional(),
});

const registerSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().max(160).optional(),
  verifyRedirectUri: z.string().trim().url().optional(),
  tx: z.string().trim().max(200).optional(),
});

const ssoOptionsSchema = z.object({
  redirectUri: z.string().trim().url().optional(),
  state: z.string().trim().min(8).max(200).optional(),
  nonce: z.string().trim().min(8).max(200).optional(),
  codeChallenge: z.string().trim().min(20).max(200).optional(),
});

export function computeDeviceHash(request: FastifyRequest, config: AppConfig): string {
  const ip = request.ip || "unknown";
  const ua = typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"] : "unknown";
  return crypto.createHmac("sha256", config.webhookHmacSecret).update(`${ip}|${ua}`).digest("hex");
}

function maskEmail(email?: string): string | undefined {
  if (!email || !email.includes("@")) return undefined;
  const [local, domain] = email.split("@");
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function decodeClaimsUnsafe(token?: string): { sub?: string; email?: string; name?: string } {
  if (!token) return {};
  try {
    const parts = token.split(".");
    if (parts.length < 2) return {};
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return {
      sub: typeof parsed.sub === "string" ? parsed.sub : undefined,
      email: typeof parsed.email === "string" ? parsed.email.toLowerCase() : undefined,
      name: typeof parsed.name === "string" ? parsed.name : undefined,
    };
  } catch {
    return {};
  }
}

function base64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function createPkceBundle(overrides?: { state?: string; nonce?: string; codeChallenge?: string }) {
  const codeVerifier = base64Url(crypto.randomBytes(48));
  const codeChallenge =
    overrides?.codeChallenge || base64Url(crypto.createHash("sha256").update(codeVerifier).digest());
  return {
    state: overrides?.state || base64Url(crypto.randomBytes(24)),
    nonce: overrides?.nonce || base64Url(crypto.randomBytes(24)),
    codeVerifier,
    codeChallenge,
  };
}

function resolveAllowedRedirectUri(config: AppConfig, requested?: string): string {
  const fallbackOrigin = config.corsAllowedOrigins[0] || "http://localhost:3000";
  const candidate = requested || `${fallbackOrigin.replace(/\/+$/, "")}/auth/callback`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw badRequest("Invalid redirectUri.");
  }
  const allowedOrigins = config.corsAllowedOrigins.map((o) => o.replace(/\/+$/, "").toLowerCase());
  if (!allowedOrigins.includes(parsed.origin.toLowerCase())) {
    throw badRequest("Redirect URI origin is not allowed.");
  }
  return parsed.toString();
}

function extractSetCookies(headers: Headers, jar: Map<string, string>): void {
  const rawList: string[] =
    typeof (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function"
      ? (headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : headers.get("set-cookie")
        ? [headers.get("set-cookie")!]
        : [];
  for (const item of rawList) {
    const firstPart = item.split(";")[0];
    const eqIdx = firstPart.indexOf("=");
    if (eqIdx > 0) {
      jar.set(firstPart.slice(0, eqIdx).trim(), firstPart.slice(eqIdx + 1).trim());
    }
  }
}

function serializeCookies(jar: Map<string, string>): string {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function startCentralTx(
  issuer: string,
  clientId: string,
  redirectUri: string,
  pkce: ReturnType<typeof createPkceBundle>,
  fetchFn: typeof fetch
): Promise<{ tx: string; cookies: Map<string, string> }> {
  const cookies = new Map<string, string>();
  const authUrl = new URL(`${issuer}/oauth2/authorize`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "openid profile email offline_access");
  authUrl.searchParams.set("state", pkce.state);
  authUrl.searchParams.set("nonce", pkce.nonce);
  authUrl.searchParams.set("code_challenge", pkce.codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const res = await fetchFn(authUrl.toString(), { method: "GET", redirect: "manual" });
  extractSetCookies(res.headers, cookies);
  const location = res.headers.get("location");
  if (location) {
    const parsedLoc = new URL(location, issuer);
    const tx = parsedLoc.searchParams.get("tx");
    if (tx) {
      return { tx, cookies };
    }
  }
  const errBody = await readJsonSafe(res);
  const msg =
    (typeof errBody.message === "string" && errBody.message) ||
    (typeof errBody.error_description === "string" && errBody.error_description) ||
    (typeof errBody.error === "string" && errBody.error) ||
    `Unable to start Orbit Central Auth transaction (${res.status}).`;
  throw new AppError(res.status >= 400 ? res.status : 502, "AUTH_TX_FAILED", msg);
}

export function registerCentralAuthRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  config: AppConfig,
  fetchFn: typeof fetch = fetch
): void {
  const issuer = config.orbitAuthIssuer.split(",")[0].trim().replace(/\/+$/, "");

  app.get("/api/v1/auth/recognized-member", async (request) => {
    const deviceHash = computeDeviceHash(request, config);
    const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const match = await db.userProfiles
      .find({ lastDeviceHash: deviceHash, lastSeenAt: { $gte: cutoff } })
      .sort({ lastSeenAt: -1 })
      .limit(1)
      .next();

    if (!match) {
      return { recognized: false };
    }
    return {
      recognized: true,
      maskedEmail: maskEmail(match.email),
      displayName: match.displayName,
    };
  });

  app.post("/api/v1/auth/sso-options", async (request) => {
    const body = ssoOptionsSchema.parse(request.body ?? {});
    const redirectUri = resolveAllowedRedirectUri(config, body.redirectUri);
    const pkce = createPkceBundle({
      state: body.state,
      nonce: body.nonce,
      codeChallenge: body.codeChallenge,
    });

    try {
      const { tx } = await startCentralTx(issuer, config.orbitAuthAudience, redirectUri, pkce, fetchFn);
      const txRes = await fetchFn(`${issuer}/api/v1/auth/transactions/${encodeURIComponent(tx)}`, {
        method: "GET",
      });
      if (!txRes.ok) {
        return { tx: null, clientName: "Orbit Finds", providers: [] };
      }
      const info = (await readJsonSafe(txRes)) as {
        client_name?: string;
        providers?: Array<{ provider: string; label: string; enabled: boolean; start_url: string }>;
      };
      return {
        tx,
        clientName: info.client_name || "Orbit Finds",
        providers: Array.isArray(info.providers) ? info.providers : [],
      };
    } catch {
      return { tx: null, clientName: "Orbit Finds", providers: [] };
    }
  });

  app.post("/api/v1/auth/login", async (request) => {
    const body = loginSchema.parse(request.body ?? {});
    const redirectUri = resolveAllowedRedirectUri(config, body.redirectUri);
    const pkce = createPkceBundle();
    const cookies = new Map<string, string>();

    const started = await startCentralTx(issuer, config.orbitAuthAudience, redirectUri, pkce, fetchFn);
    const tx = started.tx;
    for (const [k, v] of started.cookies) cookies.set(k, v);

    const txLoginRes = await fetchFn(`${issuer}/api/v1/auth/transactions/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookies.size ? { Cookie: serializeCookies(cookies) } : {}),
      },
      body: JSON.stringify({ tx, email: body.email, password: body.password }),
    });
    extractSetCookies(txLoginRes.headers, cookies);
    const txLoginData = await readJsonSafe(txLoginRes);

    if (!txLoginRes.ok) {
      const msg =
        (typeof txLoginData.message === "string" && txLoginData.message) ||
        (typeof txLoginData.error === "string" && txLoginData.error) ||
        "Invalid email or password.";
      throw new AppError(txLoginRes.status, "CENTRAL_AUTH_LOGIN_FAILED", msg);
    }

    const continueUrl =
      typeof txLoginData.continue_url === "string" ? txLoginData.continue_url : "";
    if (!continueUrl) {
      throw new AppError(502, "CENTRAL_AUTH_ERROR", "Central Auth did not return a continuation URL.");
    }

    let currentUrl = new URL(continueUrl, issuer).toString();
    let authCode: string | null = null;
    for (let hop = 0; hop < 6; hop++) {
      const hopRes = await fetchFn(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: cookies.size ? { Cookie: serializeCookies(cookies) } : undefined,
      });
      extractSetCookies(hopRes.headers, cookies);
      const loc = hopRes.headers.get("location");
      if (!loc) {
        const hopBody = await readJsonSafe(hopRes);
        const hopMsg =
          (typeof hopBody.message === "string" && hopBody.message) ||
          (typeof hopBody.error === "string" && hopBody.error) ||
          `Central Auth did not complete authorization (${hopRes.status}).`;
        throw new AppError(hopRes.status >= 400 ? hopRes.status : 502, "CENTRAL_AUTH_HOP_FAILED", hopMsg);
      }

      const nextUrl = new URL(loc, issuer);
      if (nextUrl.origin === new URL(redirectUri).origin && nextUrl.pathname === new URL(redirectUri).pathname) {
        const err = nextUrl.searchParams.get("error");
        if (err) {
          throw new AppError(
            401,
            "CENTRAL_AUTH_OIDC_ERROR",
            nextUrl.searchParams.get("error_description") || err
          );
        }
        authCode = nextUrl.searchParams.get("code");
        break;
      }
      currentUrl = nextUrl.toString();
    }

    if (!authCode) {
      throw new AppError(502, "CENTRAL_AUTH_NO_CODE", "Unable to exchange Orbit Central Auth authorization code.");
    }

    const tokenBody = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: config.orbitAuthAudience,
      code: authCode,
      redirect_uri: redirectUri,
      code_verifier: pkce.codeVerifier,
    });

    const tokenRes = await fetchFn(`${issuer}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenBody.toString(),
    });
    const tokenData = await readJsonSafe(tokenRes);
    if (!tokenRes.ok || typeof tokenData.access_token !== "string") {
      const msg =
        (typeof tokenData.error_description === "string" && tokenData.error_description) ||
        (typeof tokenData.error === "string" && tokenData.error) ||
        "Central Auth token exchange failed.";
      throw new AppError(tokenRes.status >= 400 ? tokenRes.status : 502, "CENTRAL_TOKEN_FAILED", msg);
    }

    const claims = decodeClaimsUnsafe(
      (typeof tokenData.id_token === "string" ? tokenData.id_token : undefined) || tokenData.access_token
    );
    if (claims.sub) {
      const now = new Date();
      const normalizedEmail = claims.email || body.email.trim().toLowerCase();
      await db.userProfiles.updateOne(
        { userId: claims.sub },
        {
          $setOnInsert: {
            userId: claims.sub,
            displayName: claims.name,
            role: config.adminUserSubs.includes(claims.sub) ? "admin" : "user",
            preferences: { defaultView: "grid", preferredCategories: [], emailDigest: false },
            createdAt: now,
          },
          $set: {
            email: normalizedEmail,
            lastDeviceHash: computeDeviceHash(request, config),
            lastIp: extractClientIp(request),
            lastSeenAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
      void recordIpAccessLog(db, config, request, "auth_login", {
        userId: claims.sub,
        userEmail: normalizedEmail,
        statusCode: 200,
      });
    }

    return {
      access_token: tokenData.access_token,
      id_token: typeof tokenData.id_token === "string" ? tokenData.id_token : undefined,
      refresh_token: typeof tokenData.refresh_token === "string" ? tokenData.refresh_token : undefined,
      expires_in: typeof tokenData.expires_in === "number" ? tokenData.expires_in : 600,
    };
  });

  app.post("/api/v1/auth/register", async (request, reply) => {
    const body = registerSchema.parse(request.body ?? {});
    const normalizedEmail = body.email.trim().toLowerCase();

    const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existingLocal = await db.userProfiles.findOne({
      email: { $regex: `^${escapedEmail}$`, $options: "i" },
    });
    if (existingLocal) {
      throw new AppError(
        409,
        "ACCOUNT_EXISTS",
        "You already have an Orbit account with this email. Please sign in directly instead."
      );
    }

    const fallbackOrigin = config.corsAllowedOrigins[0] || "http://localhost:3000";
    const verifyRedirectUri = body.verifyRedirectUri || `${fallbackOrigin.replace(/\/+$/, "")}/verify`;

    const res = await fetchFn(`${issuer}/api/v1/account/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: normalizedEmail,
        password: body.password,
        display_name: body.displayName?.trim() || undefined,
        tx: body.tx || undefined,
        client_id: config.orbitAuthAudience,
        verify_redirect_uri: verifyRedirectUri,
      }),
    });
    const data = await readJsonSafe(res);

    if (!res.ok) {
      const msg =
        (typeof data.message === "string" && data.message) ||
        (typeof data.error === "string" && data.error) ||
        "Registration failed.";
      if (res.status === 409 || /already.*exist|already.*registered/i.test(msg)) {
        throw new AppError(
          409,
          "ACCOUNT_EXISTS",
          "You already have an Orbit account with this email. Please sign in directly instead."
        );
      }
      throw new AppError(res.status, "CENTRAL_AUTH_REGISTER_FAILED", msg);
    }

    const message =
      typeof data.message === "string"
        ? data.message
        : "Registration submitted. Check your inbox to verify your email before signing in.";

    void recordIpAccessLog(db, config, request, "auth_register", {
      userEmail: normalizedEmail,
      statusCode: res.status,
    });

    return reply.status(res.status).send({ message, email: normalizedEmail });
  });
}
