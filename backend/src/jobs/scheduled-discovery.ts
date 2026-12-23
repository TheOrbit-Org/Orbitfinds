import { loadConfig } from "../config/env.js";
import { ensureDatabaseIndexes } from "../database/indexes.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";
import { seedDatabase } from "../database/seed.js";
import { defaultDiscoveryOrchestrator } from "../intelligence/discovery/discovery-orchestrator.service.js";

async function main() {
  const config = loadConfig();
  const db = await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
    catalogUri: config.mongoCatalogUri,
    catalogDbName: config.mongoCatalogDbName,
  });
  try {
    await ensureDatabaseIndexes(db);
    await seedDatabase(db);

    const sources = await db.discoverySources
      .find({ enabled: true, status: { $nin: ["disabled", "paused"] } })
      .toArray();

    for (const src of sources) {
      try {
        const res = await defaultDiscoveryOrchestrator.runSource(db, config, src, { jobType: "scheduled" });
        console.log(
          `[discovery] ${src.id} (${src.provider}): discovered=${res.ingested} verified=${res.verifiedPromoted} review=${res.manualReview} rejected=${res.rejected} duplicates=${res.duplicates}`
        );
      } catch (err) {
        console.error(`[discovery] ${src.id} failed (isolated):`, err instanceof Error ? err.message : err);
      }
    }

    const verifyRes = await defaultDiscoveryOrchestrator.runIncrementalVerificationSweep(db, config, 12);
    console.log(`[verification] checked=${verifyRes.checked} conflicts=${verifyRes.conflictsFound}`);

    // Refresh ranking snapshots cleanly after daily ingestion
    const windows: Array<{ window: "daily" | "weekly" | "monthly" | "rising"; sortField: string }> = [
      { window: "daily", sortField: "metrics.trendScoreDaily" },
      { window: "weekly", sortField: "metrics.trendScoreWeekly" },
      { window: "monthly", sortField: "metrics.trendScoreMonthly" },
      { window: "rising", sortField: "metrics.risingScore" },
    ];
    for (const w of windows) {
      const top = await db.projects
        .find({ status: "published" }, { projection: { slug: 1 } })
        .sort({ [w.sortField]: -1 })
        .limit(20)
        .toArray();
      await db.rankingSnapshots.insertOne({
        window: w.window,
        projectSlugs: top.map((p) => p.slug),
        computedAt: new Date(),
      });
    }
    console.log("[ranking] Refreshed daily/weekly/monthly/rising snapshots.");
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
