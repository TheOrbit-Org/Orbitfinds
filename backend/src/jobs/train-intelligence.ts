import fs from "node:fs";
import path from "node:path";
import { buildExtendedCatalogProjects } from "../database/catalog-150.js";
import { getRawSeedProjects } from "../database/seed.js";
import type { ProjectType } from "../database/schemas.js";
import { trainDiscoveryModelFromCorpus, type TrainingSample } from "../intelligence/models/discovery-model.js";

/**
 * Custom Intent + Catalog Trainer for Orbit Discovery Intelligence Engine.
 * Fits Naive Bayes & TF-IDF centroid weights directly to Orbit Discovery's
 * verified project catalog + curated user intent phrasing—replacing Guardian's
 * generic SAST weights with an ultra-lightweight (<250 KB) Vercel-ready model.
 */
const INTENT_TRAINING_PHRASES: Array<{ text: string; category: string; type: ProjectType }> = [
  { text: "lightweight ai models that run locally offline llama inference", category: "Artificial Intelligence", type: "AI" },
  { text: "ai image generator stable diffusion workflows local gpu", category: "Artificial Intelligence", type: "AI" },
  { text: "open-source linux monitoring server metrics uptime status page", category: "Developer Tools", type: "OSS" },
  { text: "something like postman api testing rest graphql client self-hosted", category: "Developer Tools", type: "OSS" },
  { text: "docker container management gui stacks volumes compose", category: "Cloud and Infrastructure", type: "OSS" },
  { text: "kubernetes cluster k8s dashboard pods orchestration", category: "Cloud and Infrastructure", type: "OSS" },
  { text: "free apis for weather data forecast json no api key", category: "APIs", type: "API" },
  { text: "self-hosted alternatives to notion collaborative wiki notes docs", category: "Productivity", type: "OSS" },
  { text: "database gui client postgresql mysql sqlite mongodb visual query", category: "Databases", type: "Tool" },
  { text: "open-source cybersecurity tools vulnerability scanner password manager vault subdomain enumeration port scan reconnaissance", category: "Security", type: "OSS" },
  { text: "free subdomains dynamic dns hosting ddns tunnel anycast dns api rest resolver domain nameserver", category: "Networking", type: "Service" },
  { text: "figma alternative vector design prototyping svg canvas ui", category: "Design", type: "OSS" },
  { text: "workflow automation zapier alternative webhooks integrations", category: "Automation", type: "OSS" },
  { text: "privacy ad blocker browser extension filter tracker blocker", category: "Browser Extensions", type: "Extension" },
  { text: "cross-platform desktop launcher notes file sharing screen capture", category: "Desktop Applications", type: "OSS" },
  { text: "privacy android ios maps messaging open-source mobile app", category: "Mobile Applications", type: "OSS" },
  { text: "product analytics business intelligence sql dashboards bi metrics", category: "Data and Analytics", type: "OSS" },
  { text: "immutable linux operating system virtualization hypervisor server os", category: "Operating Systems", type: "OSS" },
  { text: "learn coding programming tutorials exercises interactive curriculum computer science developer roadmap", category: "Education", type: "OSS" },
  { text: "google photos alternative store my photos photo backup self-hosted gallery memories immich", category: "Mobile Applications", type: "OSS" },
  { text: "skydrive onedrive google drive dropbox alternative store my files cloud storage sync nextcloud owncloud", category: "Cloud and Infrastructure", type: "OSS" },
  { text: "free domains free subdomains custom domain dns hosting freedns", category: "Networking", type: "Service" },
  { text: "crm customer relationship management sales pipeline leads contacts salesforce hubspot alternative twenty", category: "Productivity", type: "OSS" },
  { text: "game launcher steam epic alternative emulator mod manager retroarch heroic lutris prism", category: "Gaming", type: "OSS" },
  { text: "screen recorder video editor loom premiere capcut alternative losslesscut obs openscreen", category: "Design", type: "OSS" },
  { text: "discord slack microsoft teams alternative self-hosted team chat messaging spacebar rusty teams", category: "Productivity", type: "OSS" },
];

function mapOrbitFindsCategoryToModelCategory(categorySlug: string): string {
  switch (categorySlug) {
    case "ai-ml":
      return "Artificial Intelligence";
    case "developer-tools":
      return "Developer Tools";
    case "cybersecurity":
      return "Security";
    case "data-databases":
      return "Databases";
    case "productivity":
      return "Productivity";
    case "design-creative":
      return "Design";
    case "networking-infrastructure":
      return "Cloud and Infrastructure";
    case "web-development":
      return "Developer Tools";
    case "mobile-apps":
      return "Mobile Applications";
    case "linux-os":
      return "Operating Systems";
    case "gaming":
      return "Gaming";
    case "free-services":
      return "Networking";
    default:
      return "Developer Tools";
  }
}

async function main() {
  const now = new Date();
  const rawSeed = getRawSeedProjects();
  const extendedSeed = buildExtendedCatalogProjects(now);
  const samples: TrainingSample[] = [];

  for (const p of [...rawSeed, ...extendedSeed]) {
    const richText = [
      p.name,
      p.shortDescription,
      p.fullDescription,
      ...p.tags,
      ...p.keywords,
      ...p.technologies,
      ...p.languages,
      ...p.useCases,
      ...p.alternativesTo.map((a) => `alternative to ${a}`),
    ].join(" ");
    samples.push({ text: richText, category: p.category, type: p.type });
  }

  for (const intentSample of INTENT_TRAINING_PHRASES) {
    samples.push(intentSample);
    samples.push(intentSample);
    samples.push(intentSample);
  }

  // Also train on the live-verified OrbitFinds curated dataset (231+ repos)
  const orbitFindsPath = path.resolve(process.cwd(), "..", "data", "orbitfinds", "master-projects.json");
  if (fs.existsSync(orbitFindsPath)) {
    const rawOrbit = JSON.parse(fs.readFileSync(orbitFindsPath, "utf8")) as Array<{
      name: string;
      description?: string | null;
      mainCategory: string;
      categorySlug: string;
      subcategory: string;
      tags?: string[];
      languages?: string[];
      verification_status?: string;
    }>;
    for (const item of rawOrbit) {
      if (item.verification_status !== "VERIFIED") continue;
      const text = [
        item.name,
        item.description || "",
        item.mainCategory,
        item.subcategory,
        ...(item.tags || []),
        ...(item.languages || []),
      ].join(" ");
      samples.push({
        text,
        category: mapOrbitFindsCategoryToModelCategory(item.categorySlug),
        type: item.categorySlug === "ai-ml" ? "AI" : item.categorySlug === "free-services" ? "Service" : "OSS",
      });
    }
  }

  const artifact = trainDiscoveryModelFromCorpus(samples);
  const jsonText = JSON.stringify(artifact, null, 2);

  const jsonOutPath = path.resolve(process.cwd(), "src/intelligence/models/discovery-weights.json");
  const tsOutPath = path.resolve(process.cwd(), "src/intelligence/models/discovery-weights.ts");

  fs.writeFileSync(jsonOutPath, jsonText, "utf8");
  fs.writeFileSync(
    tsOutPath,
    `import type { DiscoveryWeightsArtifact } from "./discovery-model.js";\n\n// Auto-generated by npm run job:train — do not hand-edit.\nexport const TRAINED_DISCOVERY_WEIGHTS: DiscoveryWeightsArtifact = ${JSON.stringify(artifact)};\n`,
    "utf8"
  );

  const sizeKb = (Buffer.byteLength(jsonText, "utf8") / 1024).toFixed(1);
  console.log(
    JSON.stringify(
      {
        status: "trained",
        model: artifact.modelName,
        corpusSize: artifact.corpusSize,
        vocabSize: artifact.vocabSize,
        categories: artifact.categories.length,
        artifactSizeKb: Number(sizeKb),
        evalMetrics: artifact.evalMetrics,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Failed to train discovery intelligence weights:", err);
  process.exit(1);
});
