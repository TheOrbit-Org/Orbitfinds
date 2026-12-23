import { loadConfig } from "../config/env.js";
import { ensureDatabaseIndexes } from "../database/indexes.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";
import { seedDatabase } from "../database/seed.js";
import { searchGitHubRepositories } from "../integrations/github.js";
import { runDiscoverySource } from "../modules/discovery/discovery.service.js";

async function main() {
  const config = loadConfig();
  const db = await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
    catalogUri: config.mongoCatalogUri,
    catalogDbName: config.mongoCatalogDbName,
  });
  try {
    await ensureDatabaseIndexes(db);
    const stats = await seedDatabase(db);
    const totalProjects = await db.projects.countDocuments({ status: "published" });
    console.log("Seed complete:", {
      ...stats,
      usersDb: config.mongoUsersDbName,
      catalogDb: config.mongoCatalogDbName,
      totalPublishedProjects: totalProjects,
    });

    if (process.argv.includes("--fetch-github") || process.env.SEED_FETCH_GITHUB === "true") {
      const sources = await db.discoverySources.find({ enabled: true }).toArray();
      for (const src of sources) {
        try {
          const res = await runDiscoverySource(db, config, src);
          console.log(`[seed:github] ${src.id}:`, res);
        } catch (err) {
          console.warn(`[seed:github] ${src.id} skipped:`, err instanceof Error ? err.message : err);
        }
      }
      try {
        const extra = await searchGitHubRepositories("topic:developer-tools stars:>5000", config.githubToken, 5);
        console.log(`[seed:github] Verified live GitHub API sample count: ${extra.length}`);
      } catch (err) {
        console.warn("[seed:github] Direct GitHub fetch skipped:", err instanceof Error ? err.message : err);
      }
    }
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
