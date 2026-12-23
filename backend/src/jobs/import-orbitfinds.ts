import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "../config/env.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";

interface OrbitFindsProject {
  id: string;
  name: string;
  slug: string;
  repositoryUrl: string | null;
  officialWebsite: string | null;
  categorySlug: string;
  mainCategory: string;
  subcategory: string;
  licence: { spdxId: string | null; name: string | null; classification: string; verifiedFromRepo: boolean };
  founder_nominated: boolean;
  verification_status: string;
  security_status: string;
  [key: string]: unknown;
}

function normalizeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

function isValidHttpUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const dataDir = path.resolve(process.cwd(), "..", "data", "orbitfinds");

  const [
    masterProjects,
    categories,
    tags,
    alternatives,
    verificationReports,
    securityFindings,
    rejectedProjects,
    researchSources,
  ] = await Promise.all([
    readJson<OrbitFindsProject[]>(path.join(dataDir, "master-projects.json")),
    readJson<Array<{ slug: string; name: string; count: number }>>(path.join(dataDir, "categories.json")),
    readJson<Array<{ tag: string; count: number }>>(path.join(dataDir, "tags.json")),
    readJson<Array<{ originalProduct: string; alternativeSlug: string; [k: string]: unknown }>>(path.join(dataDir, "alternatives.json")),
    readJson<Array<{ projectSlug: string; [k: string]: unknown }>>(path.join(dataDir, "verification-reports.json")),
    readJson<Array<{ projectSlug: string; findingType: string; explanation: string; [k: string]: unknown }>>(path.join(dataDir, "security-findings.json")),
    readJson<Array<{ name: string; reason: string; status: string }>>(path.join(dataDir, "rejected-projects.json")),
    readJson<Array<{ source: string; [k: string]: unknown }>>(path.join(dataDir, "research-sources.json")),
  ]);

  const validCategorySlugs = new Set(categories.map((c) => c.slug));
  const seenSlugs = new Set<string>();
  const seenRepos = new Map<string, string>();
  const validationErrors: string[] = [];
  const duplicateRepos: Array<{ repo: string; kept: string; duplicate: string }> = [];

  for (const p of masterProjects) {
    p.officialWebsite = normalizeHttpUrl(p.officialWebsite);
    p.repositoryUrl = normalizeHttpUrl(p.repositoryUrl);
    if (!p.name || !p.slug || !p.categorySlug) {
      validationErrors.push(`Missing required fields on entry: ${JSON.stringify({ name: p.name, slug: p.slug })}`);
    }
    if (!validCategorySlugs.has(p.categorySlug)) {
      validationErrors.push(`Invalid categorySlug "${p.categorySlug}" on ${p.slug}`);
    }
    if (!isValidHttpUrl(p.repositoryUrl)) {
      validationErrors.push(`Invalid repositoryUrl "${p.repositoryUrl}" on ${p.slug}`);
    }
    if (!isValidHttpUrl(p.officialWebsite)) {
      validationErrors.push(`Invalid officialWebsite "${p.officialWebsite}" on ${p.slug}`);
    }
    if (seenSlugs.has(p.slug)) {
      validationErrors.push(`Duplicate slug "${p.slug}"`);
    }
    seenSlugs.add(p.slug);

    if (p.repositoryUrl) {
      const normalized = p.repositoryUrl.toLowerCase().replace(/\/+$/, "");
      const prev = seenRepos.get(normalized);
      if (prev) {
        duplicateRepos.push({ repo: normalized, kept: prev, duplicate: p.slug });
      } else {
        seenRepos.set(normalized, p.slug);
      }
    }
  }

  const dryRunSummary = {
    dryRun,
    totalProjects: masterProjects.length,
    withGitHubRepo: masterProjects.filter((p) => Boolean(p.repositoryUrl)).length,
    withoutGitHubRepo: masterProjects.filter((p) => !p.repositoryUrl).length,
    categories: categories.length,
    tags: tags.length,
    alternatives: alternatives.length,
    verificationReports: verificationReports.length,
    securityFindings: securityFindings.length,
    rejectedOrUnresolved: rejectedProjects.length,
    validationErrors: validationErrors.length,
    duplicateRepos: duplicateRepos.length,
  };

  console.log("[import-orbitfinds] Validation report:", dryRunSummary);
  if (validationErrors.length > 0) {
    console.error("[import-orbitfinds] Validation errors:", validationErrors.slice(0, 20));
    process.exit(1);
  }
  if (duplicateRepos.length > 0) {
    console.warn("[import-orbitfinds] Duplicate repo URLs detected:", duplicateRepos);
  }

  if (dryRun) {
    console.log("[import-orbitfinds] Dry-run complete. No MongoDB writes performed.");
    return;
  }

  const config = loadConfig();
  const db = await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
    catalogUri: config.mongoCatalogUri,
    catalogDbName: config.mongoCatalogDbName,
  });

  const batchId = `orbitfinds-batch-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const nowIso = new Date().toISOString();

  try {
    const catalog = db.catalogDb;
    const stagingProjects = catalog.collection("orbitfinds_staging_projects");
    const colCategories = catalog.collection("orbitfinds_categories");
    const colTags = catalog.collection("orbitfinds_tags");
    const colAlternatives = catalog.collection("orbitfinds_alternatives");
    const colReports = catalog.collection("orbitfinds_verification_reports");
    const colFindings = catalog.collection("orbitfinds_security_findings");
    const colRejected = catalog.collection("orbitfinds_rejected");
    const colSources = catalog.collection("orbitfinds_sources");
    const colBatches = catalog.collection("orbitfinds_import_batches");

    await Promise.all([
      stagingProjects.createIndex({ slug: 1 }, { unique: true }),
      stagingProjects.createIndex({ repositoryUrl: 1 }, { sparse: true }),
      stagingProjects.createIndex({ categorySlug: 1 }),
      stagingProjects.createIndex({ verification_status: 1, security_status: 1 }),
      colCategories.createIndex({ slug: 1 }, { unique: true }),
      colTags.createIndex({ tag: 1 }, { unique: true }),
      colReports.createIndex({ projectSlug: 1 }, { unique: true }),
    ]);

    const projOps = masterProjects.map((p) => ({
      updateOne: {
        filter: { slug: p.slug },
        update: {
          $set: { ...p, importBatchId: batchId, importedAt: nowIso },
        },
        upsert: true,
      },
    }));
    const projRes = projOps.length ? await stagingProjects.bulkWrite(projOps, { ordered: false }) : null;

    if (categories.length) {
      await colCategories.bulkWrite(
        categories.map((c) => ({
          updateOne: { filter: { slug: c.slug }, update: { $set: { ...c, importedAt: nowIso } }, upsert: true },
        })),
        { ordered: false }
      );
    }

    if (tags.length) {
      await colTags.bulkWrite(
        tags.map((t) => ({
          updateOne: { filter: { tag: t.tag }, update: { $set: { ...t, importedAt: nowIso } }, upsert: true },
        })),
        { ordered: false }
      );
    }

    if (alternatives.length) {
      await colAlternatives.bulkWrite(
        alternatives.map((a) => ({
          updateOne: {
            filter: { originalProduct: a.originalProduct, alternativeSlug: a.alternativeSlug },
            update: { $set: { ...a, importedAt: nowIso } },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    }

    if (verificationReports.length) {
      await colReports.bulkWrite(
        verificationReports.map((r) => ({
          updateOne: { filter: { projectSlug: r.projectSlug }, update: { $set: { ...r, importedAt: nowIso } }, upsert: true },
        })),
        { ordered: false }
      );
    }

    if (securityFindings.length) {
      await colFindings.bulkWrite(
        securityFindings.map((f) => ({
          updateOne: {
            filter: { projectSlug: f.projectSlug, findingType: f.findingType, explanation: f.explanation },
            update: { $set: { ...f, importedAt: nowIso } },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    }

    if (rejectedProjects.length) {
      await colRejected.bulkWrite(
        rejectedProjects.map((r) => ({
          updateOne: { filter: { name: r.name }, update: { $set: { ...r, importedAt: nowIso } }, upsert: true },
        })),
        { ordered: false }
      );
    }

    if (researchSources.length) {
      await colSources.bulkWrite(
        researchSources.map((s) => ({
          updateOne: { filter: { source: s.source }, update: { $set: { ...s, importedAt: nowIso } }, upsert: true },
        })),
        { ordered: false }
      );
    }

    const totalStagingCount = await stagingProjects.countDocuments();
    const batchDoc = {
      batchId,
      catalogDb: config.mongoCatalogDbName,
      importedAt: nowIso,
      sourceDir: "data/orbitfinds",
      projectsUpserted: projRes?.upsertedCount ?? 0,
      projectsModified: projRes?.modifiedCount ?? 0,
      totalStagingProjects: totalStagingCount,
      counts: dryRunSummary,
      productionProjectsUntouched: true,
    };
    await colBatches.insertOne(batchDoc);

    console.log("[import-orbitfinds] Staging import complete:", batchDoc);
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
