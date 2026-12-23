import fs from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";
import { loadConfig } from "../config/env.js";
import { connectDatabase } from "../database/mongo.js";
import { buildServer } from "../server.js";

async function main() {
  const config = loadConfig();

  // Try connecting to configured MONGODB_URI first; if unavailable, start persistent local mongod
  try {
    const db = await connectDatabase(config.mongoUri, config.mongoDbName);
    const { app } = await buildServer({ config, db, autoSeed: true });
    await app.listen({ port: config.port, host: config.host });
    console.log(`Orbit Discovery API listening on http://${config.host}:${config.port} (external MongoDB)`);
    return;
  } catch {
    console.log("[dev-local] External MongoDB not reachable; starting persistent local MongoDB instance...");
  }

  const dbPath = path.resolve(process.cwd(), ".mongo-data");
  fs.mkdirSync(dbPath, { recursive: true });

  const mongod = await MongoMemoryServer.create({
    instance: {
      dbPath,
      storageEngine: "wiredTiger",
      launchTimeout: 30000,
    },
  });

  const localUri = mongod.getUri();
  const db = await connectDatabase(localUri, config.mongoDbName);
  const { app } = await buildServer({ config: { ...config, mongoUri: localUri }, db, autoSeed: true });
  await app.listen({ port: config.port, host: config.host });
  console.log(`Orbit Discovery API listening on http://${config.host}:${config.port} (local MongoDB at ${dbPath})`);

  const shutdown = async () => {
    await app.close();
    await db.client.close();
    await mongod.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start local Orbit Discovery API:", err);
  process.exit(1);
});
