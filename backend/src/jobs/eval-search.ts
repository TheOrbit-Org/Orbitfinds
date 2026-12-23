import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "../config/env.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";
import { deterministicIntentParse } from "../integrations/llm-search.js";
import { FieldWeightedBm25Index } from "../intelligence/search/bm25-engine.js";
import { getDiscoveryModel } from "../intelligence/models/discovery-model.js";
import { executeUniversalSearch } from "../modules/search/search.service.js";

interface EvalCase {
  q: string;
  expected: string[];
}

function matchesAny(slug: string, name: string, expected: string[]): boolean {
  const s = slug.toLowerCase();
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return expected.some((e) => {
    const el = e.toLowerCase();
    const ec = el.replace(/[^a-z0-9]/g, "");
    return s === el || s.includes(el) || el.includes(s) || n === ec || (ec.length >= 4 && n.includes(ec));
  });
}

function summarize(name: string, hits1: number, hits5: number, mrrSum: number, total: number, totalMs: number) {
  console.log(
    `${name.padEnd(28)} | hit@1=${((hits1 / total) * 100).toFixed(1)}% | hit@5=${((hits5 / total) * 100).toFixed(1)}% | MRR=${(mrrSum / total).toFixed(3)} | avg=${(totalMs / total).toFixed(2)}ms`
  );
}

async function main() {
  const evalPath = path.resolve(process.cwd(), "..", "eval", "queries.jsonl");
  const lines = (await readFile(evalPath, "utf8"))
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const cases = lines.map((l) => JSON.parse(l) as EvalCase);

  const c = loadConfig();
  const db = await connectDatabase(c.mongoUsersUri, c.mongoUsersDbName, {
    catalogUri: c.mongoCatalogUri,
    catalogDbName: c.mongoCatalogDbName,
  });

  try {
    const projects = await db.projects.find({ status: "published" }).toArray();
    console.log(`[eval-search] Loaded ${projects.length} live published projects, ${cases.length} eval queries.\n`);

    const bySlug = new Map(projects.map((p) => [p.slug, p]));
    const bm25 = new FieldWeightedBm25Index(
      projects.map((p) => ({
        id: p.slug,
        name: p.name,
        aliases: p.keywords.slice(0, 12),
        alternativeTo: p.alternativesTo,
        tags: p.tags,
        keywords: p.keywords,
        category: p.category,
        description: `${p.shortDescription} ${p.fullDescription}`,
      }))
    );
    const bm25Stats = bm25.getStats();
    console.log(`[eval-search] BM25 index:`, bm25Stats, "\n");

    // 1. BM25 only (raw query tokens)
    let b1 = 0, b5 = 0, bMrr = 0, bMs = 0;
    for (const tc of cases) {
      const t0 = performance.now();
      const terms = tc.q.toLowerCase().replace(/[^a-z0-9+.#-]+/g, " ").split(/\s+/).filter(Boolean);
      const res = bm25.search(terms, 10);
      bMs += performance.now() - t0;
      const idx = res.findIndex((r) => {
        const p = bySlug.get(r.id);
        return p ? matchesAny(p.slug, p.name, tc.expected) : false;
      });
      if (idx === 0) b1++;
      if (idx >= 0 && idx < 5) b5++;
      if (idx >= 0) bMrr += 1 / (idx + 1);
    }

    // 2. BM25 + Intent/Typo/Slang normalization
    let bi1 = 0, bi5 = 0, biMrr = 0, biMs = 0;
    for (const tc of cases) {
      const t0 = performance.now();
      const intent = deterministicIntentParse(tc.q);
      const terms = [...new Set([...intent.keywords, ...(intent.alternativeTo ? intent.alternativeTo.split(/\s+/) : [])])];
      const res = bm25.search(terms.length ? terms : tc.q.split(/\s+/), 10);
      biMs += performance.now() - t0;
      const idx = res.findIndex((r) => {
        const p = bySlug.get(r.id);
        return p ? matchesAny(p.slug, p.name, tc.expected) : false;
      });
      if (idx === 0) bi1++;
      if (idx >= 0 && idx < 5) bi5++;
      if (idx >= 0) biMrr += 1 / (idx + 1);
    }

    // 3. Existing SLM TF-IDF semantic similarity only
    const slm = getDiscoveryModel();
    let s1 = 0, s5 = 0, sMrr = 0, sMs = 0;
    for (const tc of cases) {
      const t0 = performance.now();
      const ranked = projects
        .map((p) => ({
          p,
          score: slm.scoreSemanticSimilarity(
            tc.q,
            `${p.name} ${p.shortDescription} ${p.tags.join(" ")} ${p.keywords.join(" ")} ${p.alternativesTo.join(" ")}`
          ),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      sMs += performance.now() - t0;
      const idx = ranked.findIndex((r) => matchesAny(r.p.slug, r.p.name, tc.expected));
      if (idx === 0) s1++;
      if (idx >= 0 && idx < 5) s5++;
      if (idx >= 0) sMrr += 1 / (idx + 1);
    }

    // 4. Current live executeUniversalSearch (skipping network fallback via large limit=10 & test env)
    const offlineConfig = { ...c, nodeEnv: "test" as const };
    let h1 = 0, h5 = 0, hMrr = 0, hMs = 0;
    const misses: Array<{ q: string; expected: string[]; got: string[] }> = [];
    for (const tc of cases) {
      const t0 = performance.now();
      const res = await executeUniversalSearch(db, offlineConfig, { q: tc.q, limit: 10 });
      hMs += performance.now() - t0;
      const idx = res.items.findIndex((p) => matchesAny(p.slug, p.name, tc.expected));
      if (idx === 0) h1++;
      if (idx >= 0 && idx < 5) h5++;
      if (idx >= 0) hMrr += 1 / (idx + 1);
      else misses.push({ q: tc.q, expected: tc.expected, got: res.items.slice(0, 3).map((i) => i.slug) });
    }

    summarize("BM25 (raw terms)", b1, b5, bMrr, cases.length, bMs);
    summarize("BM25 + intent/typo", bi1, bi5, biMrr, cases.length, biMs);
    summarize("SLM TF-IDF only", s1, s5, sMrr, cases.length, sMs);
    summarize("Live Hybrid Search", h1, h5, hMrr, cases.length, hMs);

    console.log(`\n[eval-search] Live Hybrid misses (${misses.length}/${cases.length}):`);
    for (const m of misses.slice(0, 20)) {
      console.log(`  - "${m.q}" | expected=${JSON.stringify(m.expected)} | got=${JSON.stringify(m.got)}`);
    }
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
