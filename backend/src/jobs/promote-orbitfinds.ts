import { loadConfig } from "../config/env.js";
import { closeDatabases, connectDatabase } from "../database/mongo.js";
import type { CardColor, HostingModel, MaintenanceStatus, ProjectDocument, ProjectType } from "../database/schemas.js";
import { buildNgrams } from "../utils/levenshtein.js";
import { normalizeUrlKey } from "../utils/slug.js";

const COLOR_CYCLE: CardColor[] = ["violet", "orange", "green", "blue", "coral", "amber", "lilac"];

const ALT_MAP: Record<string, string[]> = {
  immich: ["Google Photos", "iCloud Photos", "Apple Photos"],
  photoprism: ["Google Photos", "iCloud Photos"],
  nextcloud: ["Google Drive", "OneDrive", "SkyDrive", "Dropbox"],
  owncloud: ["Google Drive", "OneDrive", "SkyDrive", "Dropbox"],
  sharry: ["WeTransfer", "Dropbox", "OneDrive", "SkyDrive"],
  twenty: ["Salesforce", "HubSpot", "Zoho CRM", "Pipedrive"],
  espocrm: ["Salesforce", "HubSpot", "Zoho CRM"],
  bruno: ["Postman", "Insomnia"],
  hoppscotch: ["Postman", "Insomnia"],
  vscodium: ["VS Code", "Visual Studio Code"],
  zed: ["VS Code", "Visual Studio Code", "Sublime Text"],
  penpot: ["Figma", "Sketch", "Adobe XD"],
  appflowy: ["Notion", "Confluence"],
  logseq: ["Notion", "Roam Research", "Obsidian"],
  affine: ["Notion", "Miro"],
  plane: ["Jira", "Linear", "Asana"],
  documenso: ["DocuSign", "HelloSign"],
  listmonk: ["Mailchimp", "Substack", "SendGrid"],
  umami: ["Google Analytics", "Mixpanel"],
  metabase: ["Tableau", "Looker", "Power BI"],
  baserow: ["Airtable"],
  spacebar: ["Discord", "Slack"],
  "rusty-teams": ["Microsoft Teams", "Slack"],
  buzz: ["Slack", "Discord"],
  "freedoms": ["Freenom", "GoDaddy", "Namecheap"],
  freedoms_alt: ["Freenom", "Namecheap"],
  "heroic-games-launcher": ["Epic Games Launcher", "GOG Galaxy"],
  lutris: ["Steam", "Epic Games Launcher"],
  "open-webui": ["ChatGPT", "Claude"],
  librechat: ["ChatGPT", "Claude"],
  "open-notebook": ["NotebookLM"],
  "openwork": ["Claude Cowork"],
  upscayl: ["Topaz Gigapixel", "Adobe Photoshop"],
  openscreen: ["Loom", "Screen Studio"],
  recordly: ["Loom", "Screen Studio"],
  losslesscut: ["Adobe Premiere"],
  graphite: ["Adobe Illustrator", "Figma"],
  signoz: ["Datadog", "New Relic"],
  "uptime-kuma": ["UptimeRobot", "Pingdom"],
  bitwarden: ["1Password", "LastPass"],
  keepassxc: ["1Password", "LastPass"],
  coolify: ["Heroku", "Vercel", "Netlify"],
  supabase: ["Firebase"],
  miniflux: ["Feedly", "Inoreader"],
  "stirling-pdf": ["Adobe Acrobat"],
  "local-send": ["AirDrop", "SHAREit"],
  localsend: ["AirDrop", "SHAREit"],
  argus: ["Windows Task Manager", "HWiNFO"],
  maccy: ["Paste", "Clipboard Managers"],
  rectangle: ["Magnet", "BetterSnapTool"],
};

const EXTRA_KEYWORDS: Record<string, string[]> = {
  immich: ["photo", "photos", "backup", "gallery", "google photos", "store photos", "self-hosted photos"],
  freedoms: ["free domains", "free domain", "subdomain", "subdomains", "dns", "stackryze"],
  freedoms2: ["free domains", "free domain", "subdomain", "subdomains", "dns"],
  "free-domains": ["free domains", "free domain", "subdomain", "subdomains", "dns"],
  freedoms_repo: ["free domains", "free domain", "subdomain", "subdomains", "dns"],
  sharry: ["file sharing", "store files", "cloud storage", "skydrive", "onedrive", "dropbox"],
  nextcloud: ["cloud storage", "store files", "skydrive", "onedrive", "google drive", "dropbox", "sync"],
  twenty: ["crm", "sales", "pipeline", "leads", "contacts", "customer relationship"],
  espocrm: ["crm", "sales", "pipeline", "leads", "contacts", "customer relationship"],
  "free-for-dev": ["free", "cloud", "hosting", "domains", "tiers", "developer resources"],
  "public-apis": ["free apis", "api", "rest", "weather", "public apis"],
};

function mapCategory(slug: string): string {
  switch (slug) {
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

function mapType(categorySlug: string, projectType?: string): ProjectType {
  if (categorySlug === "ai-ml" || projectType === "ai") return "AI";
  if (categorySlug === "free-services" || projectType === "free_service") return "Service";
  return "OSS";
}

function mapMaintenance(m?: string): MaintenanceStatus {
  if (m === "active") return "Active";
  if (m === "archived") return "Archived";
  return "Recently updated";
}

async function fetchAndAddPopularRepo(
  fullName: string,
  meta: {
    name: string;
    slug: string;
    category: string;
    kind: string;
    type: ProjectType;
    alternativesTo: string[];
    keywords: string[];
    useCases: string[];
    hosting: HostingModel[];
  },
  token: string | undefined,
  now: Date
): Promise<ProjectDocument | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OrbitFinds-Promote/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com/repos/${fullName}`, { headers });
  if (!res.ok) return null;
  const repo = (await res.json()) as {
    full_name: string;
    html_url: string;
    homepage?: string | null;
    description?: string | null;
    stargazers_count: number;
    forks_count: number;
    language?: string | null;
    topics?: string[];
    pushed_at: string;
    archived: boolean;
    license?: { spdx_id?: string | null } | null;
  };
  const desc = repo.description || `${meta.name} — verified open-source project.`;
  const website =
    repo.homepage && /^https?:\/\//i.test(repo.homepage)
      ? repo.homepage
      : repo.homepage && /^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(repo.homepage)
        ? `https://${repo.homepage}`
        : undefined;

  const allTokens = [
    meta.name,
    desc,
    meta.category,
    ...meta.keywords,
    ...meta.alternativesTo,
    ...(repo.topics || []),
  ].join(" ");

  return {
    slug: meta.slug,
    name: meta.name,
    mark: meta.name.slice(0, 2).toUpperCase(),
    color: "green",
    kind: meta.kind,
    type: meta.type,
    category: meta.category,
    categories: [meta.category],
    shortDescription: desc.slice(0, 180),
    fullDescription: desc,
    features: meta.useCases,
    useCases: meta.useCases,
    keywords: [...new Set([...meta.keywords, ...(repo.topics || [])])],
    tags: [...new Set([meta.kind, ...(repo.topics || []).slice(0, 5)])],
    technologies: repo.language ? [repo.language] : [],
    languages: repo.language ? [repo.language] : [],
    alternativesTo: meta.alternativesTo,
    licence: repo.license?.spdx_id || "AGPL-3.0",
    pricing: "Free",
    hosting: meta.hosting,
    platforms: ["Web", "Linux", "Docker"],
    maintenance: repo.archived ? "Archived" : "Active",
    source: "GitHub",
    website,
    repository: repo.html_url,
    repositoryName: repo.full_name,
    documentationUrl: website || repo.html_url,
    screenshots: [],
    lastUpdatedAt: repo.pushed_at,
    normalizedWebsiteKey: normalizeUrlKey(website),
    normalizedRepoKey: normalizeUrlKey(repo.html_url),
    searchNgrams: buildNgrams(allTokens, 3),
    verification: {
      repositoryVerified: true,
      officialWebsiteChecked: Boolean(website),
      licenceChecked: Boolean(repo.license?.spdx_id),
      maintainerOwnershipVerified: false,
      maintenanceChecked: true,
      verifiedAt: now.toISOString(),
      verifiedBy: "orbitfinds-live-promote",
    },
    metrics: {
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      views: 0,
      saves: 0,
      outboundClicks: 0,
      searchHits: 0,
      trendScoreDaily: Math.min(95, Math.round(Math.log10(Math.max(10, repo.stargazers_count)) * 18)),
      trendScoreWeekly: Math.min(95, Math.round(Math.log10(Math.max(10, repo.stargazers_count)) * 17)),
      trendScoreMonthly: Math.min(95, Math.round(Math.log10(Math.max(10, repo.stargazers_count)) * 16)),
      risingScore: 70,
      dataQualityScore: 88,
    },
    editorsPick: false,
    founder_nominated: false,
    discovery_source: "orbitfinds_popular_seed",
    curation_status: "verified",
    security_status: "VERIFIED",
    status: "published",
    createdAt: now,
    updatedAt: now,
  };
}

async function main() {
  const config = loadConfig();
  const now = new Date();
  const db = await connectDatabase(config.mongoUsersUri, config.mongoUsersDbName, {
    catalogUri: config.mongoCatalogUri,
    catalogDbName: config.mongoCatalogDbName,
  });

  try {
    const staging = db.catalogDb.collection("orbitfinds_staging_projects");
    const verifiedDocs = await staging.find({ verification_status: "VERIFIED" }).toArray();
    console.log(`[promote-orbitfinds] Found ${verifiedDocs.length} VERIFIED staging projects to promote.`);

    let promoted = 0;
    let skipped = 0;

    for (let i = 0; i < verifiedDocs.length; i++) {
      const s = verifiedDocs[i] as Record<string, unknown>;
      const slug = String(s.slug || "");
      const name = String(s.name || "");
      const repoUrl = typeof s.repositoryUrl === "string" ? s.repositoryUrl : undefined;
      if (!slug || !name || !repoUrl) {
        skipped++;
        continue;
      }

      const categorySlug = String(s.categorySlug || "developer-tools");
      const category = mapCategory(categorySlug);
      const subcategory = String(s.subcategory || category);
      const desc = String(s.description || `${name} — verified ${subcategory.toLowerCase()} project.`);
      const licenceObj = (s.licence || {}) as { spdxId?: string | null; verifiedFromRepo?: boolean };
      const qa = (s.qualityAssessment || {}) as { maintenanceStatus?: string };
      const languages = Array.isArray(s.languages) ? (s.languages as string[]) : [];
      const tags = Array.isArray(s.tags) ? (s.tags as string[]) : [];
      const platforms = Array.isArray(s.supportedPlatforms) && s.supportedPlatforms.length
        ? (s.supportedPlatforms as string[])
        : ["Web"];
      const stars = typeof s.stars === "number" ? s.stars : 0;
      const forks = typeof s.forks === "number" ? s.forks : 0;
      const website = typeof s.officialWebsite === "string" && /^https?:\/\//i.test(s.officialWebsite)
        ? s.officialWebsite
        : undefined;
      const repoName = repoUrl.replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");

      const alts = ALT_MAP[slug.toLowerCase()] || [];
      const extraKw = EXTRA_KEYWORDS[slug.toLowerCase()] || [];
      const isFreeDomainRepo = /freedomain/i.test(repoName) || /domain/i.test(subcategory);
      const keywords = [
        ...new Set([
          ...tags.map((t) => t.toLowerCase()),
          subcategory.toLowerCase(),
          ...extraKw,
          ...(isFreeDomainRepo ? ["free domains", "free domain", "subdomain", "subdomains", "dns"] : []),
        ]),
      ];

      const ngramSource = [name, desc, category, subcategory, ...keywords, ...alts, ...languages].join(" ");
      const normalizedRepoKey = normalizeUrlKey(repoUrl);
      const existing = await db.projects.findOne({
        $or: [{ slug }, ...(normalizedRepoKey ? [{ normalizedRepoKey }] : [])],
      });

      const doc: ProjectDocument = {
        slug: existing?.slug || slug,
        name,
        mark: existing?.mark || name.slice(0, 2).toUpperCase(),
        color: existing?.color || COLOR_CYCLE[i % COLOR_CYCLE.length],
        kind: subcategory,
        type: mapType(categorySlug, typeof s.projectType === "string" ? s.projectType : undefined),
        category: existing?.category || category,
        categories: [...new Set([existing?.category || category, category])],
        shortDescription: desc.slice(0, 180),
        fullDescription: desc,
        features: existing?.features?.length ? existing.features : [subcategory],
        useCases: existing?.useCases?.length ? existing.useCases : [subcategory],
        keywords: [...new Set([...(existing?.keywords || []), ...keywords])],
        tags: [...new Set([...(existing?.tags || []), ...tags])],
        technologies: [...new Set([...(existing?.technologies || []), ...languages])],
        languages,
        alternativesTo: [...new Set([...(existing?.alternativesTo || []), ...alts])],
        licence: licenceObj.spdxId || existing?.licence || "MIT",
        pricing: existing?.pricing || "Free",
        hosting: existing?.hosting?.length
          ? existing.hosting
          : categorySlug === "networking-infrastructure" || categorySlug === "productivity"
            ? ["Self-hosted", "Cloud"]
            : ["Local", "Self-hosted"],
        platforms,
        maintenance: mapMaintenance(qa.maintenanceStatus),
        source: "GitHub",
        website: website || existing?.website,
        repository: repoUrl,
        repositoryName: repoName,
        documentationUrl: website || existing?.documentationUrl || repoUrl,
        screenshots: existing?.screenshots || [],
        lastUpdatedAt: typeof s.lastUpdatedAt === "string" ? s.lastUpdatedAt : existing?.lastUpdatedAt,
        normalizedWebsiteKey: normalizeUrlKey(website || existing?.website),
        normalizedRepoKey,
        searchNgrams: buildNgrams(ngramSource, 3),
        verification: {
          repositoryVerified: true,
          officialWebsiteChecked: Boolean(website || existing?.verification?.officialWebsiteChecked),
          licenceChecked: Boolean(licenceObj.verifiedFromRepo || existing?.verification?.licenceChecked),
          maintainerOwnershipVerified: existing?.verification?.maintainerOwnershipVerified || false,
          maintenanceChecked: true,
          verifiedAt: now.toISOString(),
          verifiedBy: "orbitfinds-live-promote",
          notes: "Promoted from OrbitFinds VERIFIED staging batch.",
        },
        metrics: {
          stars: Math.max(stars, existing?.metrics?.stars || 0),
          forks: Math.max(forks, existing?.metrics?.forks || 0),
          views: existing?.metrics?.views || 0,
          saves: existing?.metrics?.saves || 0,
          outboundClicks: existing?.metrics?.outboundClicks || 0,
          searchHits: existing?.metrics?.searchHits || 0,
          trendScoreDaily: Math.max(existing?.metrics?.trendScoreDaily || 0, Math.min(96, Math.round(Math.log10(Math.max(10, stars)) * 18))),
          trendScoreWeekly: Math.max(existing?.metrics?.trendScoreWeekly || 0, Math.min(95, Math.round(Math.log10(Math.max(10, stars)) * 17))),
          trendScoreMonthly: Math.max(existing?.metrics?.trendScoreMonthly || 0, Math.min(95, Math.round(Math.log10(Math.max(10, stars)) * 16))),
          risingScore: existing?.metrics?.risingScore || 65,
          dataQualityScore: Math.max(existing?.metrics?.dataQualityScore || 0, 84),
        },
        editorsPick: Boolean(existing?.editorsPick),
        founder_nominated: Boolean(s.founder_nominated || existing?.founder_nominated),
        discovery_source: String(s.discovery_source || existing?.discovery_source || "orbitfinds_curation"),
        curation_status: "verified",
        security_status: "VERIFIED",
        status: "published",
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await db.projects.updateOne(
        { slug: doc.slug },
        { $set: doc },
        { upsert: true }
      );
      promoted++;
    }

    // Add a few high-demand popular repos specifically requested for smart search (Google Photos / SkyDrive / CRM)
    const extraPopular = [
      {
        repo: "nextcloud/server",
        meta: {
          name: "Nextcloud",
          slug: "nextcloud",
          category: "Cloud and Infrastructure",
          kind: "Cloud Storage & Sync",
          type: "OSS" as ProjectType,
          alternativesTo: ["Google Drive", "OneDrive", "SkyDrive", "Dropbox", "iCloud Drive"],
          keywords: ["cloud", "storage", "files", "store files", "skydrive", "onedrive", "google drive", "dropbox", "sync", "photos"],
          useCases: ["Self-hosted cloud storage", "Sync files across devices", "Replace OneDrive / Google Drive / Dropbox"],
          hosting: ["Self-hosted", "Cloud"] as HostingModel[],
        },
      },
      {
        repo: "twentyhq/twenty",
        meta: {
          name: "Twenty",
          slug: "twenty-crm",
          category: "Productivity",
          kind: "Open-Source CRM",
          type: "OSS" as ProjectType,
          alternativesTo: ["Salesforce", "HubSpot", "Pipedrive", "Zoho CRM"],
          keywords: ["crm", "sales", "pipeline", "leads", "contacts", "customer relationship", "salesforce alternative", "hubspot alternative"],
          useCases: ["Open-source CRM", "Manage sales pipelines & contacts", "Self-hosted Salesforce alternative"],
          hosting: ["Self-hosted", "Cloud"] as HostingModel[],
        },
      },
      {
        repo: "photoprism/photoprism",
        meta: {
          name: "PhotoPrism",
          slug: "photoprism",
          category: "Mobile Applications",
          kind: "Photo Management",
          type: "OSS" as ProjectType,
          alternativesTo: ["Google Photos", "iCloud Photos", "Apple Photos"],
          keywords: ["photo", "photos", "backup", "gallery", "store photos", "google photos alternative", "ai photo search"],
          useCases: ["Store and organize photos privately", "Self-hosted Google Photos alternative"],
          hosting: ["Self-hosted", "Local"] as HostingModel[],
        },
      },
    ];

    let popularAdded = 0;
    for (const item of extraPopular) {
      const existing = await db.projects.findOne({ slug: item.meta.slug });
      if (existing) continue;
      const fetched = await fetchAndAddPopularRepo(item.repo, item.meta, config.githubToken, now);
      if (fetched) {
        await db.projects.updateOne({ slug: fetched.slug }, { $set: fetched }, { upsert: true });
        popularAdded++;
      }
    }

    const totalLive = await db.projects.countDocuments({ status: "published" });
    console.log("[promote-orbitfinds] Promotion complete:", {
      promotedFromStaging: promoted,
      skipped,
      extraPopularAdded: popularAdded,
      totalPublishedLive: totalLive,
    });
  } finally {
    await closeDatabases(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
