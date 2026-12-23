import Fastify from "fastify";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/env.js";
import { connectDatabase, type DatabaseContext } from "../src/database/mongo.js";
import { registerCentralAuthRoutes } from "../src/modules/auth/central-auth.routes.js";
import { AppError } from "../src/utils/errors.js";

let mongod: MongoMemoryServer;
let db: DatabaseContext;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  db = await connectDatabase(mongod.getUri(), "orbit_auth_proxy_test");
});

afterAll(async () => {
  await db?.client.close();
  await mongod?.stop();
});

function buildProxyTestApp(mockFetch: typeof fetch) {
  const app = Fastify({ logger: false });
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message } });
    }
    return reply.status(500).send({ error: { code: "INTERNAL", message: String(err) } });
  });
  const config = {
    ...loadConfig(),
    nodeEnv: "test",
    orbitAuthIssuer: "https://auth.theorbit.in",
    orbitAuthAudience: "orbit-web-spa",
    corsAllowedOrigins: ["http://localhost:3000"],
  };
  registerCentralAuthRoutes(app, db, config, mockFetch);
  return app;
}

describe("Orbit Central Auth Server-to-Server Proxy", () => {
  it("completes normal login directly against Central Auth without external UI redirect", async () => {
    const mockFetch = (async (input: string | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("https://auth.theorbit.in/oauth2/authorize")) {
        const cookie = (init?.headers as Record<string, string> | undefined)?.Cookie || "";
        if (cookie.includes("ORBIT_AUTH_SESSION=ok")) {
          return new Response(null, {
            status: 302,
            headers: { location: "http://localhost:3000/auth/callback?code=auth-code-123&state=s1" },
          });
        }
        return new Response(null, {
          status: 302,
          headers: { location: "http://localhost:3000/login?tx=tx-abc" },
        });
      }
      if (url === "https://auth.theorbit.in/api/v1/auth/transactions/login") {
        const parsed = JSON.parse(String(init?.body || "{}")) as { tx: string; email: string; password: string };
        expect(parsed.tx).toBe("tx-abc");
        if (parsed.password !== "CorrectPass123!") {
          return new Response(JSON.stringify({ message: "Invalid email or password." }), { status: 401 });
        }
        return new Response(
          JSON.stringify({
            authenticated: true,
            continue_url: "https://auth.theorbit.in/api/v1/auth/transactions/continue?ct=ct-xyz",
            expires_in_seconds: 60,
          }),
          { status: 200 }
        );
      }
      if (url.startsWith("https://auth.theorbit.in/api/v1/auth/transactions/continue")) {
        return new Response(null, {
          status: 302,
          headers: {
            "set-cookie": "ORBIT_AUTH_SESSION=ok; Path=/; HttpOnly",
            location: "https://auth.theorbit.in/oauth2/authorize?client_id=orbit-web-spa",
          },
        });
      }
      if (url === "https://auth.theorbit.in/oauth2/token") {
        return new Response(
          JSON.stringify({
            access_token: "hdr.eyJzdWIiOiJvcmJpdC0xIn0.sig",
            id_token: "hdr.eyJzdWIiOiJvcmJpdC0xIiwiZW1haWwiOiJhbGV4QG9yYml0LmluIn0.sig",
            refresh_token: "ref-1",
            expires_in: 600,
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    const app = buildProxyTestApp(mockFetch);

    const badRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "alex@orbit.in", password: "wrong", redirectUri: "http://localhost:3000/auth/callback" },
    });
    expect(badRes.statusCode).toBe(401);
    expect(badRes.json().error.message).toBe("Invalid email or password.");

    const okRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: {
        email: "alex@orbit.in",
        password: "CorrectPass123!",
        redirectUri: "http://localhost:3000/auth/callback",
      },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().access_token).toBe("hdr.eyJzdWIiOiJvcmJpdC0xIn0.sig");
    await app.close();
  });

  it("blocks duplicate signup when account already exists and forwards new registration to Central Auth", async () => {
    await db.userProfiles.insertOne({
      userId: "existing-sub-1",
      email: "already@orbit.in",
      displayName: "Existing User",
      role: "user",
      preferences: { defaultView: "grid", preferredCategories: [], emailDigest: false },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const mockFetch = (async (input: string | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://auth.theorbit.in/api/v1/account/register") {
        return new Response(JSON.stringify({ message: "Verification email sent." }), { status: 202 });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    const app = buildProxyTestApp(mockFetch);

    const dupRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "already@orbit.in", password: "Password1234!", displayName: "Dup" },
    });
    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.json().error.code).toBe("ACCOUNT_EXISTS");

    const newRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "newuser@orbit.in", password: "Password1234!", displayName: "New User" },
    });
    expect(newRes.statusCode).toBe(202);
    expect(newRes.json().message).toContain("Verification");
    await app.close();
  });

  it("recognizes returning member by device/IP hash and resolves Central Auth OAuth providers", async () => {
    const mockFetch = (async (input: string | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("https://auth.theorbit.in/oauth2/authorize")) {
        return new Response(null, {
          status: 302,
          headers: { location: "http://localhost:3000/login?tx=tx-social-1" },
        });
      }
      if (url === "https://auth.theorbit.in/api/v1/auth/transactions/tx-social-1") {
        return new Response(
          JSON.stringify({
            client_name: "Orbit Discover",
            providers: [
              { provider: "google", label: "Google", enabled: true, start_url: "https://auth.theorbit.in/api/v1/auth/oauth/google/start?tx=tx-social-1" },
              { provider: "github", label: "GitHub", enabled: true, start_url: "https://auth.theorbit.in/api/v1/auth/oauth/github/start?tx=tx-social-1" },
            ],
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    const app = buildProxyTestApp(mockFetch);

    // Trigger profile creation / device recognition via the same IP + user-agent as test 1 default inject ("lightMyRequest")
    const recognizedSame = await app.inject({
      method: "GET",
      url: "/api/v1/auth/recognized-member",
    });
    expect(recognizedSame.statusCode).toBe(200);
    expect(recognizedSame.json().recognized).toBe(true);
    expect(recognizedSame.json().maskedEmail).toBe("al***@orbit.in");

    // Different User-Agent on same IP must not claim match
    const recognizedOther = await app.inject({
      method: "GET",
      url: "/api/v1/auth/recognized-member",
      headers: { "user-agent": "completely-different-device/9.9" },
    });
    expect(recognizedOther.statusCode).toBe(200);
    expect(recognizedOther.json().recognized).toBe(false);

    const ssoRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/sso-options",
      payload: { redirectUri: "http://localhost:3000/auth/callback" },
    });
    expect(ssoRes.statusCode).toBe(200);
    expect(ssoRes.json().tx).toBe("tx-social-1");
    expect(ssoRes.json().providers.map((p: { provider: string }) => p.provider)).toEqual(["google", "github"]);
    await app.close();
  });
});
