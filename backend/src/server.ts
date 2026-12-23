import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { loadConfig, type AppConfig } from "./config/env.js";
import { ensureDatabaseIndexes } from "./database/indexes.js";
import { connectDatabase, type DatabaseContext } from "./database/mongo.js";
import { seedDatabase } from "./database/seed.js";
import { createAuthMiddleware, type TokenVerifierFn } from "./middleware/auth.js";
import { registerAdminRoutes } from "./modules/admin/admin.routes.js";
import { registerCentralAuthRoutes } from "./modules/auth/central-auth.routes.js";
import { registerCategoryRoutes } from "./modules/categories/categories.routes.js";
import { registerCollectionRoutes } from "./modules/collections/collections.routes.js";
import { registerDiagramRoutes } from "./modules/diagrams/diagrams.routes.js";
import { registerDiscoveryRoutes } from "./modules/discovery/discovery.routes.js";
import { registerIdeaRoutes } from "./modules/ideas/ideas.routes.js";
import { registerProjectRoutes } from "./modules/projects/projects.routes.js";
import { registerReportRoutes } from "./modules/reports/reports.routes.js";
import { registerSavedRoutes } from "./modules/saved/saved.routes.js";
import { registerSearchRoutes } from "./modules/search/search.routes.js";
import { registerSubmissionRoutes } from "./modules/submissions/submissions.routes.js";
import { registerTrendingRoutes } from "./modules/trending/trending.routes.js";
import { registerUserRoutes } from "./modules/users/users.routes.js";
import { AppError } from "./utils/errors.js";
import { recordIpAccessLog } from "./utils/ip-log.js";

export interface BuildServerOptions {
  config?: AppConfig;
  db?: DatabaseContext;
  tokenVerifier?: TokenVerifierFn;
  autoSeed?: boolean;
}

export async function buildServer(options: BuildServerOptions = {}): Promise<{
  app: FastifyInstance;
  db: DatabaseContext;
  config: AppConfig;
}> {
  const config = options.config ?? loadConfig();
  const db =
    options.db ??
    (await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
      catalogUri: config.mongoCatalogUri,
      catalogDbName: config.mongoCatalogDbName,
    }));

  await ensureDatabaseIndexes(db);
  if (options.autoSeed !== false) {
    await seedDatabase(db);
  }

  const app = Fastify({
    logger: config.nodeEnv !== "test",
    bodyLimit: 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });

  await app.register(cors, {
    origin: config.corsAllowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Orbit-Signature", "X-Orbit-Timestamp"],
  });

  await app.register(rateLimit, {
    max: 180,
    timeWindow: "1 minute",
  });

  const { optionalAuth, requireAuth, requireAdmin } = createAuthMiddleware(
    config,
    db,
    options.tokenVerifier
  );

  app.addHook("onRequest", optionalAuth);

  app.addHook("onResponse", (request, reply, done) => {
    const method = request.method;
    const pathOnly = (request.url || "/").split("?")[0];
    if (method !== "OPTIONS" && pathOnly !== "/health" && pathOnly.startsWith("/api/")) {
      void recordIpAccessLog(db, config, request, "api_access", {
        statusCode: reply.statusCode,
      });
    }
    done();
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: { code: err.code, message: err.message, details: err.details },
      });
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request payload.",
          details: err.flatten(),
        },
      });
    }
    if ((err as { statusCode?: number }).statusCode === 429) {
      return reply.status(429).send({
        error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down." },
      });
    }
    app.log.error(err);
    return reply.status(500).send({
      error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
    });
  });

  app.get("/", async () => ({
    status: "ok",
    service: "orbit-discovery-backend",
    health: "/health",
  }));

  app.get("/health", async () => {
    await Promise.all([
      db.usersDb.command({ ping: 1 }),
      db.catalogDb.command({ ping: 1 }),
    ]);
    return {
      status: "ok",
      service: "orbit-discovery-backend",
      usersDb: config.mongoUsersDbName,
      catalogDb: config.mongoCatalogDbName,
      authIssuer: config.orbitAuthIssuer,
    };
  });

  registerSearchRoutes(app, db, config);
  registerCentralAuthRoutes(app, db, config);
  registerProjectRoutes(app, db, config);
  registerCategoryRoutes(app, db);
  registerTrendingRoutes(app, db);
  registerDiscoveryRoutes(app, db, config);
  registerReportRoutes(app, db);
  registerSubmissionRoutes(app, db, requireAuth);
  registerSavedRoutes(app, db, requireAuth);
  registerCollectionRoutes(app, db, requireAuth);
  registerIdeaRoutes(app, db, requireAuth);
  registerDiagramRoutes(app, db, requireAuth);
  registerUserRoutes(app, db, config, requireAuth);
  registerAdminRoutes(app, db, config, requireAdmin);

  return { app, db, config };
}

const isMain = import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` ||
  process.argv[1]?.endsWith("server.ts") ||
  process.argv[1]?.endsWith("server.js");

if (isMain && process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  buildServer()
    .then(async ({ app, config }) => {
      await app.listen({ port: config.port, host: config.host });
      console.log(`Orbit Discovery API listening on http://${config.host}:${config.port}`);
    })
    .catch((err) => {
      console.error("Failed to start Orbit Discovery backend:", err);
      process.exit(1);
    });
}
