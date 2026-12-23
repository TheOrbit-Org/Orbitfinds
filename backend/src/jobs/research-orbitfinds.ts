import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "../config/env.js";
import { slugify } from "../utils/slug.js";

type SecurityStatus = "VERIFIED" | "CAUTION" | "WARNING" | "UNDER_REVIEW" | "REJECTED";
type LicenceClass = "OSI_APPROVED" | "SOURCE_AVAILABLE" | "CUSTOM" | "NO_LICENCE" | "FREE_SERVICE" | "UNKNOWN";

interface GitHubRepoRaw {
  full_name: string;
  name: string;
  owner: { login: string };
  html_url: string;
  homepage: string | null;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  fork: boolean;
  created_at: string;
  pushed_at: string;
  updated_at: string;
  default_branch: string;
  license: { spdx_id: string | null; name: string | null } | null;
}

interface OrbitFindsRecord {
  id: string;
  name: string;
  slug: string;
  owner: string | null;
  repositoryUrl: string | null;
  officialWebsite: string | null;
  readmeUrl: string | null;
  documentationUrl: string | null;
  description: string | null;
  mainCategory: string;
  categorySlug: string;
  subcategory: string;
  projectType: "oss" | "ai" | "game_tool" | "security_tool" | "free_service" | "app";
  tags: string[];
  languages: string[];
  licence: {
    spdxId: string | null;
    name: string | null;
    classification: LicenceClass;
    verifiedFromRepo: boolean;
  };
  supportedPlatforms: string[];
  latestRelease: string | null;
  createdAt: string | null;
  lastUpdatedAt: string | null;
  archived: boolean;
  fork: boolean;
  stars: number;
  forks: number;
  founder_nominated: boolean;
  discovery_source: "founder_submission" | "github_search" | "curated_registry";
  curation_status: "pending_review" | "under_review" | "verified" | "caution" | "warning" | "rejected";
  security_status: SecurityStatus;
  verification_status: "VERIFIED" | "UNDER_REVIEW" | "CAUTION" | "REJECTED";
  qualityAssessment: {
    licenceClarity: "high" | "medium" | "low";
    maintenanceStatus: "active" | "moderate" | "stale" | "archived" | "unknown";
    documentationPresent: boolean;
    notes: string;
  };
  evidenceUrls: string[];
  unresolvedQuestions: string[];
  lastVerifiedAt: string;
}

interface SecurityFinding {
  projectSlug: string;
  findingType: "missing_licence" | "archived_repository" | "stale_maintenance" | "unverified_source" | "non_osi_licence" | "missing_url";
  severity: "info" | "low" | "medium" | "high";
  explanation: string;
  evidenceUrl: string | null;
  detectedAt: string;
  reviewDate: string;
  status: "open" | "needs_review";
  confidence: "high" | "medium" | "low";
}

const OSI_LICENCES = new Set([
  "MIT",
  "Apache-2.0",
  "GPL-2.0",
  "GPL-3.0",
  "AGPL-3.0",
  "LGPL-2.1",
  "LGPL-3.0",
  "MPL-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Unlicense",
  "Zlib",
  "BSL-1.0",
  "EPL-2.0",
  "CC0-1.0",
  "0BSD",
]);

function classifyLicence(spdxId: string | null | undefined, name: string | null | undefined): LicenceClass {
  if (!spdxId || spdxId === "NOASSERTION") {
    if (name && /source|elastic|bsl|sspl|commercial/i.test(name)) return "SOURCE_AVAILABLE";
    if (name && /other|custom/i.test(name)) return "CUSTOM";
    return "NO_LICENCE";
  }
  if (OSI_LICENCES.has(spdxId)) return "OSI_APPROVED";
  if (/BSL|SSPL|BUSL|Elastic|PolyForm/i.test(spdxId)) return "SOURCE_AVAILABLE";
  return "CUSTOM";
}

function assessMaintenance(pushedAt: string | null, archived: boolean): "active" | "moderate" | "stale" | "archived" | "unknown" {
  if (archived) return "archived";
  if (!pushedAt) return "unknown";
  const ageDays = (Date.now() - new Date(pushedAt).getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays <= 180) return "active";
  if (ageDays <= 540) return "moderate";
  return "stale";
}

function inferPlatforms(repo: GitHubRepoRaw, extraHint = ""): string[] {
  const hay = `${repo.description || ""} ${(repo.topics || []).join(" ")} ${extraHint}`.toLowerCase();
  const out = new Set<string>();
  if (/\bwindows\b|\bwin32\b/.test(hay)) out.add("Windows");
  if (/\blinux\b|\bubuntu\b|\bappimage\b|\bflatpak\b/.test(hay)) out.add("Linux");
  if (/\bmacos\b|\bmac\b|\bdarwin\b|\bios\b/.test(hay)) out.add("macOS");
  if (/\bandroid\b/.test(hay)) out.add("Android");
  if (/\bweb\b|\bbrowser\b|\bself-hosted\b|\breact\b|\bnext\.js\b/.test(hay)) out.add("Web");
  if (/\bdocker\b|\bcontainer\b/.test(hay)) out.add("Docker");
  if (out.size === 0) out.add("Cross-platform");
  return [...out];
}

interface FounderCandidate {
  name: string;
  mainCategory: string;
  categorySlug: string;
  subcategory: string;
  knownRepo?: string;
  knownWebsite?: string;
  searchQuery?: string;
  missingSourceReason?: string;
  note?: string;
}

const FOUNDER_NOMINATED: FounderCandidate[] = [
  // Batch 1 — Text list (all resolved via live web/GitHub research + user links)
  { name: "Rusty Teams", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Communication", knownRepo: "danieldaeschle/rusty-teams", note: "Unofficial native Microsoft Teams client in Rust." },
  { name: "Droidspaces", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "Android & Containers", knownRepo: "ravindu644/Droidspaces-OSS" },
  { name: "OpenGame", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Game Development & AI", knownRepo: "nexu-io/opengame" },
  { name: "BoltTorrent", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "BitTorrent Clients", knownRepo: "Piwqust/BoltTorrent" },
  { name: "Popost", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Video & Social Content", knownRepo: "PopostAI/popost", note: "Additional commercial licence restrictions; verify before classifying as OSI-approved open-source." },
  { name: "Anarlog", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Meeting Notes", knownRepo: "fastrepl/anarlog", note: "Community edition is MIT; enterprise components have separate licensing." },
  { name: "Rakazo", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Autonomous Agents", knownRepo: "elie222/rakazo" },
  { name: "OpenScreen", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Screen Recording", knownRepo: "BeamRecorder/Beam" },
  { name: "OpenMontage Studio", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Video Editing", knownRepo: "charliewwdev/OpenMontage", note: "Verify public source-code availability before classifying as open-source." },
  { name: "SigNoz", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Observability", knownRepo: "SigNoz/signoz", knownWebsite: "https://signoz.io" },
  { name: "72pt", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Fonts & Typography", missingSourceReason: "Proprietary iOS/macOS app by Sachin Sivankutty that curates OFL/open-source fonts from GitHub/GitLab — not an open-source repo itself." },
  { name: "Aurral", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Music Players", knownRepo: "lklynet/aurral", knownWebsite: "https://aurral.com" },
  { name: "optimizerDuck", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "Windows Optimization", knownRepo: "itsfatduck/optimizerDuck", note: "Requires admin privileges and edits Windows registry/services; review tweaks and create a restore point." },
  { name: "Hydra Launcher", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Game Launchers", knownRepo: "hydralauncher/hydra", knownWebsite: "https://hydralauncher.gg" },
  { name: "Free Fall", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Utilities", knownRepo: "walidboulanouar/freefall" },
  { name: "OpenSky", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Alternatives", knownRepo: "saadkamal/opensky" },
  { name: "RustCord", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Communication", knownRepo: "VRonGitHub/RustCord", note: "Unofficial native Rust Discord client; third-party clients violate Discord Terms of Service." },

  // Batch 1 — Founder screenshot picks
  { name: "Argus", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "System Monitoring", knownRepo: "Ray-lea/Argus" },
  { name: "ponytail", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Coding Assistants", knownRepo: "DietrichGebert/ponytail" },
  { name: "magnitude", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Runtimes", knownRepo: "magnitudedev/magnitude", knownWebsite: "https://magnitude.dev" },
  { name: "worldmonitor", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "Real-Time Dashboards", knownRepo: "koala73/worldmonitor" },
  { name: "archify", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Architecture Diagrams", knownRepo: "tt-a1i/archify", knownWebsite: "https://archify.si" },
  { name: "awesome-design-md", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UI Design Systems", knownRepo: "VoltAgent/awesome-design-md" },
  { name: "Orbkit", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "zzzzshawn/orbkit", note: "Mixed licensing: core runtime + 14 orbs are MIT; 19 XorDev shader ports are non-commercial with attribution." },
  { name: "OpenPencil", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UI Design Editors", knownRepo: "open-pencil/open-pencil", knownWebsite: "https://openpencil.dev" },
  { name: "OpenDesign", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Design Workspaces", knownRepo: "nexu-io/open-design", knownWebsite: "https://open-design.ai" },
  { name: "Upscayl", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Image Editors", knownRepo: "upscayl/upscayl", knownWebsite: "https://upscayl.org" },
  { name: "Penpot", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UI Design", knownRepo: "penpot/penpot", knownWebsite: "https://penpot.app" },
  { name: "chort", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Design Canvas", knownRepo: "deeflect/chort", knownWebsite: "https://chort.design" },
  { name: "Doan", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Design Canvas", knownRepo: "SinhyeokKang/doan-design", knownWebsite: "https://doan.design" },
  { name: "Tidy", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Design Canvas", knownRepo: "tidydesigns/tidy", knownWebsite: "https://tidydesign.co" },

  // Batch 2 — Founder screenshot picks (all resolved via live web search)
  { name: "Onlook", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Visual Code Editors", knownRepo: "onlook-dev/onlook", knownWebsite: "https://onlook.com" },
  { name: "Firecamp", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "API Testing Tools", knownRepo: "firecamp-dev/firecamp", knownWebsite: "https://firecamp.io" },
  { name: "ZapFast Plus", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Communication", knownRepo: "lucasapolinarioo/zapfast-plus", note: "Unofficial WhatsApp client fork in Rust; violates WhatsApp ToS and carries account-ban risk." },
  { name: "Strix", mainCategory: "Cybersecurity", categorySlug: "cybersecurity", subcategory: "AI Penetration Testing", knownRepo: "usestrix/strix", knownWebsite: "https://strix.ai" },
  { name: "Midulive", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Streaming Software", knownRepo: "midudev/midulive", knownWebsite: "https://midu.live" },
  { name: "0security", mainCategory: "Cybersecurity", categorySlug: "cybersecurity", subcategory: "AI Security Agents", knownRepo: "0sec-labs/0security", knownWebsite: "https://0.security" },
  { name: "BookOrbit", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Self-Hosted Library", knownRepo: "bookorbit/bookorbit", knownWebsite: "https://bookorbit.app" },
  { name: "Open Ultron", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Voice AI Assistants", knownRepo: "codeWithNitish01/OpenUltron" },
  { name: "rustyfiles", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "File Managers", knownRepo: "gelenmedya/rustyfiles", knownWebsite: "https://rustyfiles.com" },
  { name: "PixelPerch", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "Windows Utilities", knownRepo: "Rover1218/PixelPerch" },
  { name: "libredesk", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Customer Support", knownRepo: "abhinavxd/libredesk", knownWebsite: "https://libredesk.io" },
  { name: "Ladybird", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Web Browsers", knownRepo: "LadybirdBrowser/ladybird", knownWebsite: "https://ladybird.org" },
  { name: "Plannotator", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "AI Code Review", knownRepo: "backnotprop/plannotator", knownWebsite: "https://plannotator.ai" },
  { name: "Pixso", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Proprietary Design Tool (Free Tier)", missingSourceReason: "Commercial/freemium AI UI/UX design tool — not open-source; keep separate from OSS catalogue." },
  { name: "UXPin", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Proprietary Design Tool", missingSourceReason: "Commercial design & prototyping platform — not open-source; keep separate from OSS catalogue." },
  { name: "ProtoPie", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Proprietary Prototyping Tool", missingSourceReason: "Commercial prototyping platform — not open-source; keep separate from OSS catalogue." },
  { name: "Paper", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Canvas (Check OSS Status)", missingSourceReason: "Commercial/agent design canvas shown in screenshot — confirm open-source repository before listing under OSS." },

  // Batch 3 — Founder screenshot picks (all verified via live web search)
  { name: "PhoneBox", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "Phone Desk Panel & PC Monitor", knownRepo: "ersinkoc/phonebox" },
  { name: "Lintsure", mainCategory: "Cybersecurity", categorySlug: "cybersecurity", subcategory: "AI Code Compliance & Security", knownRepo: "lintsure/lintsure" },
  { name: "DockTail", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Tailscale & Reverse Proxies", knownRepo: "marvinvr/docktail" },
  { name: "Vulnerator AI", mainCategory: "Cybersecurity", categorySlug: "cybersecurity", subcategory: "AI Penetration Testing", knownRepo: "irraz/vulnerator-ai", note: "Offensive pentesting framework; for authorized lab/CTF use only — verify scope-guard settings." },
  { name: "Obs Lite", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Screen Recording", knownRepo: "25Dark25/ObsLite", knownWebsite: "https://25dark25.github.io/ObsLite/" },
  { name: "Flectar Mail", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Email Clients", knownRepo: "flectar/mail" },
  { name: "ZenNotes", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Note-Taking", knownRepo: "ZenNotes/zennotes", knownWebsite: "https://zennotes.org" },
  { name: "Montscan", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Document OCR & Naming", knownRepo: "sh4den/Montscan", knownWebsite: "https://montscan.github.io" },
  { name: "Crumbs", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Note-Taking", knownRepo: "bretzel-app/crumbs", knownWebsite: "https://crumbs.bretzel.app" },
  { name: "Fredy", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Automation & Alerts", knownRepo: "orangecoding/fredy", knownWebsite: "https://fredy.orange-coding.net" },
  { name: "Monitee Agent", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Server Monitoring", knownRepo: "Krillsson/monitee-agent", knownWebsite: "https://monitee.app", note: "Agent is open-source; mobile dashboard app has free + pro tiers." },
  { name: "It's a Plan", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Project Management", knownRepo: "croffasia/itsaplan", knownWebsite: "https://itsaplan.dev" },
  { name: "Ergo-Uncensored", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Open-Weight Models (Hugging Face)", missingSourceReason: "Hugging Face model (OpenUncensored/Ergo-Uncensored) under amazon-ergo-open-weight-license — review model license & safety before publishing." },
  { name: "OpenIDEA", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "IDEs", knownRepo: "l0ng-ai/openidea", knownWebsite: "https://openidea.sh" },
  { name: "Homedroid", mainCategory: "Mobile Applications", categorySlug: "mobile-apps", subcategory: "Android Home Server", knownRepo: "sudiptacmd/homedroid" },
  { name: "Tailcat", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "VPN & Tunnels", knownRepo: "tailscale/tailcat" },
  { name: "Cheip OS", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "Mobile Operating Systems", knownRepo: "cheipstudio-cmyk/cheip-os" },
  { name: "SurfSense", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Research Assistant", knownRepo: "MODSetter/SurfSense" },
  { name: "Excaliself", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Whiteboarding & Diagrams", knownRepo: "maciekzygmunt/excaliself", knownWebsite: "https://excaliself.com" },
  { name: "Quackback", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Customer Support & Feedback", knownRepo: "QuackbackIO/quackback" },
  { name: "React Bits", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "DavidHDev/react-bits", knownWebsite: "https://reactbits.dev" },
  { name: "Dice UI", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "sadmann7/diceui", knownWebsite: "https://www.diceui.com" },
  { name: "Kokonut UI", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "kokonut-labs/kokonutui", knownWebsite: "https://kokonutui.com" },
  { name: "Base UI", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "mui/base-ui", knownWebsite: "https://base-ui.com" },
  { name: "Motion Primitives", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "ibelick/motion-primitives", knownWebsite: "https://motion-primitives.com" },
  { name: "Tailark", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "tailark/blocks", knownWebsite: "https://tailark.com" },
  { name: "Craftwork Components", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Design Assets", knownWebsite: "https://craftwork.design/components", missingSourceReason: "Commercial/freemium UI component resource — confirm OSS license before listing under open-source." },
  { name: "coss ui", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Component Libraries", knownWebsite: "https://coss.com/ui", missingSourceReason: "Listed in founder UI component sheet; confirm official GitHub repository & license." },
  { name: "Skiper UI", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Component Libraries", knownWebsite: "https://skiper-ui.com", missingSourceReason: "Listed in founder UI component sheet; confirm free vs pro license terms." },

  // Batch 4 — Founder screenshot picks (all verified via live web search)
  { name: "OvertChat", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Applications", knownRepo: "yoloyash/overtchat", knownWebsite: "https://overtchat.com" },
  { name: "MailCheap", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Newsletter & Email", knownRepo: "marclou/mailcheap", knownWebsite: "https://mailcheap.ai" },
  { name: "HolyArrs", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Self-Hosted Media Hub", knownRepo: "HolyArrs/HolyArrs", knownWebsite: "https://holyarrs.com" },
  { name: "Clipy", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "AI Screen Recording", knownRepo: "clipy-recorder/clipy", knownWebsite: "https://clipy.online" },
  { name: "WinDock", mainCategory: "Mobile Applications", categorySlug: "mobile-apps", subcategory: "Phone Dock & PC Remote", knownRepo: "aliihsaad/WinDock" },
  { name: "OpenBitFun", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Agent Harness", knownRepo: "openBitFun/OpenBitFun" },
  { name: "ffframes", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Programmatic Video", knownRepo: "dmtrKovalenko/fframes", knownWebsite: "https://fframes.studio" },
  { name: "Mimvox", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local Voice Cloning & TTS", knownRepo: "tarpetos/mimvox" },
  { name: "OpenMotion", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Video Editing", knownRepo: "nexu-io/openmotion" },
  { name: "Eglantine", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Emulators", knownRepo: "Eglantine-Community/Eglantine", note: "Experimental Switch 2 emulator derived from Eden/yuzu/Sudachi; review legal/trademark risk before publishing." },
  { name: "serve-sim", mainCategory: "Mobile Applications", categorySlug: "mobile-apps", subcategory: "iOS Simulator Streaming", knownRepo: "EvanBacon/serve-sim" },
  { name: "CPUI", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Rust UI Frameworks", knownRepo: "DEEIX-AI/cpui" },
  { name: "rust-anything", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Migration & AI Coding Tools", knownRepo: "erkamyaman/rust-anything" },
  { name: "agy-fast", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "MCP Servers & Plugins", knownRepo: "INK-Q/agy-fast" },
  { name: "Gitea", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Self-Hosted Git", knownRepo: "go-gitea/gitea", knownWebsite: "https://about.gitea.com" },
  { name: "Umami", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "Web Analytics", knownRepo: "umami-software/umami", knownWebsite: "https://umami.is" },
  { name: "Baserow", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "Spreadsheet Databases", knownRepo: "baserow/baserow", knownWebsite: "https://baserow.io" },

  // Batch 5 — Founder screenshot picks (all verified via live web search)
  { name: "listmonk", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Newsletter & Mailing Lists", knownRepo: "knadh/listmonk", knownWebsite: "https://listmonk.app" },
  { name: "Documenso", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "E-Signatures", knownRepo: "documenso/documenso", knownWebsite: "https://documenso.com" },
  { name: "XBOX CLI", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Game Development CLI", knownRepo: "xbox/cli" },
  { name: "pen.dev", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Design Canvas", knownWebsite: "https://www.pen.dev", missingSourceReason: "Agentic canvas (formerly Pencil.dev); verify open-source repository vs proprietary desktop app before publishing under OSS." },
  { name: "Astro ASO", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "App Store Optimization (Commercial)", knownWebsite: "https://tryastro.app", missingSourceReason: "Commercial macOS ASO tool — not open-source; keep separate from OSS catalogue." },
  { name: "asc", mainCategory: "Mobile Applications", categorySlug: "mobile-apps", subcategory: "App Store Connect CLI", knownRepo: "rorkai/App-Store-Connect-CLI", knownWebsite: "https://asccli.sh" },
  { name: "Ultramock", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Device Mockup Tool", knownWebsite: "https://www.ultramock.io", missingSourceReason: "Verify open-source license vs commercial SaaS before publishing under OSS." },
  { name: "ego-lite", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Browser Automation", knownRepo: "citrolabs/ego-lite", knownWebsite: "https://lite.ego.app" },
  { name: "MausBot", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Autonomous Agents", knownRepo: "milind-soni/OpenMausBot", knownWebsite: "https://mausbot.com" },
  { name: "Nod", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Personal AI Agents", knownRepo: "n8n-io/nod" },
  { name: "json-render", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Generative UI Frameworks", knownRepo: "vercel-labs/json-render", knownWebsite: "https://json-render.dev" },
  { name: "agent-browser", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Browser Automation", knownRepo: "vercel-labs/agent-browser", knownWebsite: "https://agent-browser.dev" },
  { name: "Magpie", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "LLM Gateways & Routers", knownRepo: "yetone/magpie", knownWebsite: "https://usemagpie.ai" },
  { name: "Horizon", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Open-Source Games", knownRepo: "horizon-rust/horizon", note: "Rust reimplementation of Minecraft: Java Edition; requires legally owned game assets." },
  { name: "Mobbin MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Reference MCP (Commercial)", knownWebsite: "https://mobbin.com/mcp", missingSourceReason: "Commercial design reference MCP server (Pro/Team plans) — keep separate from OSS catalogue." },

  // Batch 6 — Founder screenshot picks (MCP servers, AI UI skills, Design Systems & DevTools)
  { name: "Blender MCP", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "3D & MCP Servers", knownRepo: "ahujasid/mcp-for-blender", knownWebsite: "https://mcp-for-blender.com" },
  { name: "Craftwork MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Assets MCP (Commercial)", knownWebsite: "https://craftwork.design/mcp", missingSourceReason: "Commercial design asset MCP server — keep separate from OSS catalogue." },
  { name: "Figma MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design MCP (Official)", knownWebsite: "https://figma.com/mcp-catalog", missingSourceReason: "Official MCP server for proprietary Figma platform — keep separate from OSS catalogue." },
  { name: "Framer MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design MCP (Official)", knownWebsite: "https://framer.com/mcp", missingSourceReason: "Official MCP server for proprietary Framer platform — keep separate from OSS catalogue." },
  { name: "Spline MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "3D Design MCP (Free Tier)", knownWebsite: "https://spline.design/mcp", missingSourceReason: "Official MCP server for Spline (20 free calls/day) — free-tier service, not OSS." },
  { name: "shadcn MCP", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component MCP", knownRepo: "shadcn-ui/ui", knownWebsite: "https://ui.shadcn.com/mcp" },
  { name: "Penpot MCP", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UI Design MCP", knownRepo: "penpot/penpot", knownWebsite: "https://penpot.app/ai/mcp-server", note: "Official MCP server inside penpot/penpot/tree/develop/mcp." },
  { name: "Stageshow", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI UI Skills", knownWebsite: "https://benji.org/stageshow", missingSourceReason: "AI skill for generating faux UI; verify license and repository URL." },
  { name: "Libraries.dev", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "Jakubantalik/Libraries.dev", knownWebsite: "https://libraries.dev" },
  { name: "SPEC-01 Hardware", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "shuding/spec-01", knownWebsite: "https://spec-01.vercel.app" },
  { name: "Canvas (getcanvas.cc)", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI Design Tool (Mac)", knownWebsite: "https://getcanvas.cc", missingSourceReason: "Mac design tool for AI agents; verify open-source repository vs proprietary app." },
  { name: "HUMAN.md", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design & Writing Manifesto", knownWebsite: "https://www.human-md.ai", missingSourceReason: "Web manifesto/reference resource — not an open-source software repository." },
  { name: "aidesign.guide", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Systems Directory", knownWebsite: "https://www.aidesign.guide/design-systems", missingSourceReason: "Curated directory of 185 design systems — reference resource, not a single OSS repo." },
  { name: "emilkowalski/skills", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI UI Skills", knownRepo: "emilkowalski/skills", knownWebsite: "https://aiforui.dev/skills" },
  { name: "DevTools Desktop", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Offline Developer Toolkit", knownRepo: "me-shaon/devtools", knownWebsite: "https://devtools.ahmedshamim.com" },

  // Batch 7 — Founder screenshot picks (all verified via live web search; Adescargar.Net rejected)
  { name: "Elements", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "crafter-station/elements", knownWebsite: "https://www.tryelements.dev" },
  { name: "Pin UI", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "shadcn-labs/pin-ui", knownWebsite: "https://www.pinui.xyz" },
  { name: "Screenshot to Code", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Coding Assistants", knownRepo: "abi/screenshot-to-code", knownWebsite: "https://screenshottocode.com" },
  { name: "LibreChat", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Applications", knownRepo: "danny-avila/LibreChat", knownWebsite: "https://www.librechat.ai" },
  { name: "Meme Search", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Search Engines", knownRepo: "neonwatty/meme-search", knownWebsite: "https://meme-search.neonwatty.com" },
  { name: "Keystatic", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "CMS Platforms", knownRepo: "Thinkmill/keystatic", knownWebsite: "https://keystatic.com" },
  { name: "ComfyUI", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Image & Video Generation", knownRepo: "comfyanonymous/ComfyUI", knownWebsite: "https://comfy.org" },
  { name: "Recordly", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Screen Recording", knownRepo: "webadderallorg/Recordly", knownWebsite: "https://recordly.dev" },
  { name: "Mole", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "macOS System Cleaner", knownRepo: "tw93/Mole" },
  { name: "Maccy", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Clipboard Managers", knownRepo: "p0deje/Maccy", knownWebsite: "https://maccy.app" },
  { name: "Rectangle", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Window Managers", knownRepo: "rxhanson/Rectangle", knownWebsite: "https://rectangleapp.com" },
  { name: "VoiceInk", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local Voice Dictation", knownRepo: "Beingpax/VoiceInk", knownWebsite: "https://tryvoiceink.com", note: "GPL-3.0 open-source if built from source; signed macOS binary is a one-time purchase." },
  { name: "MaCursor", mainCategory: "Operating Systems & Linux", categorySlug: "linux-os", subcategory: "macOS Utilities", knownRepo: "writronic/MaCursor" },
  { name: "morphicons", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "SVG Icon Animation", knownRepo: "guillermolg00/morphicons", knownWebsite: "https://www.morphicons.com" },

  // Batch 8 — Founder screenshot picks (all verified; Strix & public-apis deduplicated)
  { name: "uisfx", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UI Sound Effects", knownRepo: "romainsimon/uisfx", knownWebsite: "https://uisfx.com" },
  { name: "shadcn Registry Directory", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Component Directory", knownWebsite: "https://ui.shadcn.com/docs/directory", missingSourceReason: "Directory of community shadcn/ui registries — reference listing, not a single OSS repo." },
  { name: "Freebuff", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Ad-Supported AI Coding Agents", knownRepo: "CodebuffAI/freebuff", knownWebsite: "https://freebuff.com", note: "Free coding models funded by ads; distinguish from ad-free open-source local runners." },
  { name: "Diagram Design", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "AI Diagramming Skills", knownRepo: "cathrynlavery/diagram-design", knownWebsite: "https://cathrynlavery.github.io/diagram-design" },
  { name: "I Have ADHD", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Prompt & Agent Skills", knownRepo: "ayghri/i-have-adhd" },
  { name: "AI Job Search", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Job Search Assistants", knownRepo: "ai-job-search-dev/ai-job-search" },
  { name: "Open Generative AI", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Image & Video Generation", knownRepo: "Anil-matcha/Open-Generative-AI", note: "Frontend studio routes heavy 400+ frontier models via Muapi.ai API key; local weights supported only for select pipelines." },
  { name: "OpenSEO", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "SEO & Analytics", knownRepo: "every-app/open-seo", knownWebsite: "https://openseo.so", note: "Open-source UI/MCP; brings your own DataForSEO pay-as-you-go API key." },
  { name: "Book to Skill", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Agent Skills", knownRepo: "virgiliojr94/book-to-skill", knownWebsite: "https://booktoskill.com" },
  { name: "OmniRoute", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "LLM Gateways & Routers", knownRepo: "cheaper-inference/OmniRoute", knownWebsite: "https://omniroute.online" },
  { name: "Open Notebook", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Research Assistant", knownRepo: "lfnovo/open-notebook", knownWebsite: "https://open-notebook.ai" },
  { name: "No AI Slop", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Writing Skills", knownRepo: "petergyang/no-ai-slop" },
  { name: "system-design-primer", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Learning Resources", knownRepo: "donnemartin/system-design-primer" },

  // Batch 9 — Founder screenshot picks (learning classics, AI stack, icons, video & speech)
  { name: "awesome", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Curated Directories", knownRepo: "sindresorhus/awesome" },
  { name: "build-your-own-x", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Learning Resources", knownRepo: "codecrafters-io/build-your-own-x" },
  { name: "developer-roadmap", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Learning Resources", knownRepo: "kamranahmedse/developer-roadmap", knownWebsite: "https://roadmap.sh" },
  { name: "free-programming-books", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Learning Resources", knownRepo: "EbookFoundation/free-programming-books" },
  { name: "coding-interview-university", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Learning Resources", knownRepo: "jwasham/coding-interview-university" },
  { name: "Dify", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Workflow Automation", knownRepo: "langgenius/dify", knownWebsite: "https://dify.ai" },
  { name: "Crawl4AI", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Data Scraping", knownRepo: "unclecode/crawl4ai" },
  { name: "Stirling-PDF", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "PDF Toolkits", knownRepo: "Stirling-Tools/Stirling-PDF", knownWebsite: "https://www.stirlingpdf.com" },
  { name: "Supabase", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "Backend & Postgres Platform", knownRepo: "supabase/supabase", knownWebsite: "https://supabase.com" },
  { name: "Langflow", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Agent Builders", knownRepo: "langflow-ai/langflow", knownWebsite: "https://www.langflow.org" },
  { name: "Browser Use", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Browser Automation", knownRepo: "browser-use/browser-use" },
  { name: "Open WebUI", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Applications", knownRepo: "open-webui/open-webui", knownWebsite: "https://openwebui.com" },
  { name: "mx-icons", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "SVG Icon Libraries", knownRepo: "ig-imanish/mx-icons" },
  { name: "LosslessCut", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Video Editing", knownRepo: "mifi/lossless-cut" },
  { name: "Handy", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local Voice Dictation", knownRepo: "cjpais/Handy" },

  // Batch 10 — Founder screenshot picks (AI voice/web MCP, robotics series, icons & UX; OpenSEO deduplicated)
  { name: "wigolo", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "MCP Servers & Web Search", knownRepo: "KnockOutEZ/wigolo" },
  { name: "Voicebox", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local Voice Cloning & TTS", knownRepo: "jamiepine/voicebox" },
  { name: "PythonRobotics", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Robotics & Learning", knownRepo: "AtsushiSakai/PythonRobotics" },
  { name: "LeRobot", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Robotics & Embodied AI", knownRepo: "huggingface/lerobot" },
  { name: "MuJoCo", mainCategory: "Gaming", categorySlug: "gaming", subcategory: "Physics Engines & Sim", knownRepo: "google-deepmind/mujoco" },
  { name: "robotics-coursework", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Robotics & Learning", knownRepo: "mithi/robotics-coursework" },
  { name: "Robotics Toolbox", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Robotics & Learning", knownRepo: "petercorke/robotics-toolbox-python" },
  { name: "ModernRobotics", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Robotics & Learning", knownRepo: "NxRLab/ModernRobotics" },
  { name: "robotics_essentials_ros2", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Robotics & ROS 2", knownRepo: "henki-robotics/robotics_essentials_ros2" },
  { name: "Iconoir", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "SVG Icon Libraries", knownRepo: "iconoir-icons/iconoir", knownWebsite: "https://iconoir.com" },
  { name: "AppFlowy", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Project & Knowledge Management", knownRepo: "AppFlowy-IO/AppFlowy", knownWebsite: "https://appflowy.io" },
  { name: "Quant-UX", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "UX Prototyping & Testing", knownRepo: "KlausSchaefers/quant-ux", knownWebsite: "https://quant-ux.com" },

  // Batch 11 — Founder screenshot picks (all verified via live web search; Mobbin MCP deduplicated; Starter Pack paid bundle promo skipped)
  { name: "OpenMoji", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Open-Source Emoji Libraries", knownRepo: "hfg-gmuend/openmoji", knownWebsite: "https://openmoji.org", note: "CC BY-SA 4.0 license (attribution + share-alike required)." },
  { name: "Graphite", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Vector Graphics & Animation", knownRepo: "GraphiteEditor/Graphite", knownWebsite: "https://graphite.art", note: "Dual-licensed under MIT OR Apache-2.0." },
  { name: "InspoAI", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI Design Inspiration & MCP", knownRepo: "inspoai-studio/inspoai-studio", knownWebsite: "https://www.inspoai.io", note: "Source-available (PolyForm Noncommercial License) with hosted MCP server — not OSI-approved open source." },
  { name: "Lazyweb", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Research MCP", knownRepo: "LazywebHQ/lazyweb-skill", knownWebsite: "https://www.lazyweb.com", note: "Public agent skill repo for the proprietary hosted Lazyweb MCP server (lazyweb.com/mcp)." },
  { name: "Refero MCP", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Reference MCP (Commercial)", knownWebsite: "https://refero.design", missingSourceReason: "Proprietary design reference library and hosted MCP server — keep separate from OSS catalogue." },
  { name: "Nicelydone", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Flow Reference & MCP (Commercial)", knownWebsite: "https://nicelydone.club", missingSourceReason: "Proprietary SaaS UX screenshot archive and MCP server — keep separate from OSS catalogue." },
  { name: "Originkit", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Animated UI Components (Freemium)", knownRepo: "vellum-ai/originkit", knownWebsite: "https://originkit.dev", note: "Freemium animated component library with MCP support; verify individual component licensing." },
  { name: "Ship Studio", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Agentic Development Workspaces", knownRepo: "ship-studio/ship-studio", knownWebsite: "https://ship.studio" },
  { name: "MiroMiro", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Design Token Inspector (Commercial)", knownWebsite: "https://miromiro.app", missingSourceReason: "Proprietary Chrome extension and design token inspector — no public OSS repository." },
  { name: "Lightswind UI", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "codingstella/Lightswind-UI-Library", knownWebsite: "https://lightswind.com", note: "Dual-licensed: MIT for free components, commercial license for Pro blocks/templates." },
  { name: "Before", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "App Store Screenshot Gallery", knownWebsite: "https://before.click", missingSourceReason: "Curated App Store screenshot inspiration directory — reference website, not an OSS repo." },
  { name: "Prime UI (primeui.com)", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI Website Foundation", knownWebsite: "https://primeui.com", missingSourceReason: "AI-generated website foundation platform (distinct from PrimeTek PrimeUI component suite); verify OSS repo vs commercial SaaS." },
  { name: "Astryx", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Agent-Ready Design Systems", knownRepo: "meta/astryx", knownWebsite: "https://astryx.atmeta.com" },

  // Batch 12 — Founder screenshot picks (all verified via live web search; Strix, OpenSEO & Refero MCP deduplicated)
  { name: "cs249r_book", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "ML Systems Textbooks & Learning", knownRepo: "harvard-edge/cs249r_book", note: "Component-based licensing: textbook CC BY-NC-ND 4.0, curriculum CC BY-NC-SA 4.0, software frameworks Apache-2.0 / MIT." },
  { name: "herdr", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "AI Agent Terminals", knownRepo: "ogulcancelik/herdr", note: "Rust terminal for running a fleet of coding agents side by side (Apache-2.0)." },
  { name: "codex-plugin-cc", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Coding Agent Plugins", knownRepo: "openai/codex-plugin-cc", note: "OpenAI official plugin to run Codex reviews & delegation inside Claude Code (Apache-2.0)." },
  { name: "Superpowers", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Agent Skills Frameworks", knownRepo: "obra/superpowers", note: "Structured software development methodology & skills framework for coding agents (MIT)." },
  { name: "chrome-devtools-mcp", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Browser Debugging MCP", knownRepo: "ChromeDevTools/chrome-devtools-mcp", note: "Official Google Chrome DevTools MCP server for live DOM, console, network & perf debugging (Apache-2.0)." },
  { name: "Instatic", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Self-Hosted Static CMS", knownRepo: "CoreBunch/instatic", note: "Self-hosted visual CMS exporting plain portable HTML (MIT)." },
  { name: "CAD skills (text-to-cad)", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "CAD & AI Agent Skills", knownRepo: "earthtojake/text-to-cad", note: "Open-source CAD/CAE/CAM skill harness for Codex & Claude Code (MIT)." },
  { name: "OpenWork", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Open-Source Agent Workspaces", knownRepo: "different-ai/openwork", note: "Open-source Claude Cowork alternative. Hybrid license: core MIT, enterprise ee/ subfolder under OpenWork EE License." },
  { name: "Buzz", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Human-Agent Collaboration", knownRepo: "block/buzz", note: "Block's self-hostable relay workspace where humans and agents build together (Apache-2.0)." },
  { name: "Aceternity UI", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Component Libraries (Proprietary)", knownWebsite: "https://ui.aceternity.com", missingSourceReason: "Proprietary digital asset license (100+ free components for end products, paid Pro blocks/templates, redistribution prohibited) — keep separate from OSS catalogue." },
  { name: "21st.dev", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Registries", knownRepo: "21st-dev/registry", knownWebsite: "https://21st.dev", note: "Open-source registry CLI/SDK (MIT) & magic-mcp (ISC); individual community components on the marketplace carry author-defined licenses." },
  { name: "Componentry", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Animated UI Components", knownRepo: "harshjdhv/componentry", knownWebsite: "https://componentry.dev", note: "MIT-licensed React animation components; components using GSAP carry separate third-party license terms." },

  // Batch 13 — Founder screenshot picks (all verified via live web search; ego-lite deduplicated)
  { name: "Toggle Supply", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "UI Component Libraries", knownRepo: "jaretpeerson/toggleSupply", knownWebsite: "https://toggle.supply", note: "Hand-coded UI components and micro-interactions; verify explicit SPDX license in repo." },
  { name: "Motion", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "Animation Libraries", knownRepo: "motiondivision/motion", knownWebsite: "https://motion.dev", note: "Production-grade web animation library (formerly Framer Motion), MIT-licensed." },
  { name: "Toolfolio", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Tool Directories (Commercial)", knownWebsite: "https://toolfolio.com", missingSourceReason: "Sponsored web directory of design/dev tools — commercial reference directory, not an OSS project." },
  { name: "Tolgee", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Localization & i18n", knownRepo: "tolgee/tolgee-platform", knownWebsite: "https://tolgee.io", note: "Open-core: core Apache-2.0, enterprise ee/ directories under Tolgee EE License V1." },
  { name: "Miniflux", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "RSS & Feed Readers", knownRepo: "miniflux/v2", knownWebsite: "https://miniflux.app", note: "Minimalist, opinionated self-hosted RSS reader (Apache-2.0)." },
  { name: "Plane", mainCategory: "Productivity", categorySlug: "productivity", subcategory: "Project Management", knownRepo: "makeplane/plane", knownWebsite: "https://plane.so", note: "Self-hosted project & knowledge management platform (AGPL-3.0)." },
  { name: "LobeHub", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Agent Orchestration", knownRepo: "lobehub/lobe-chat", knownWebsite: "https://lobehub.com", note: "Source-available (LobeHub Community License based on Apache-2.0 with commercial derivative restrictions)." },
  { name: "Metabase", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "BI & Analytics", knownRepo: "metabase/metabase", knownWebsite: "https://www.metabase.com", note: "Dual-licensed: core AGPL-3.0, enterprise/ directory under Metabase Commercial License." },
  { name: "Zensical", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Documentation Generators", knownRepo: "zensical/zensical", knownWebsite: "https://zensical.org", note: "Modern static site/docs generator by Material for MkDocs team (core MIT; optional Studio app separate EULA)." },
  { name: "tirreno", mainCategory: "Cybersecurity", categorySlug: "cybersecurity", subcategory: "Threat & Fraud Monitoring", knownRepo: "tirrenotechnologies/tirreno", note: "Open-source security framework to monitor threats, fraud & abuse (AGPL-3.0)." },
  { name: "Orcah Studio", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "Local AI Video Search", knownRepo: "IliasHad/orcah-studio", note: "Formerly Edit Mind; local-first AI video search engine (AGPL-3.0 self-hostable; paid desktop pre-order optional)." },
  { name: "Sharry", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Self-Hosted File Sharing", knownRepo: "eikek/sharry", note: "Convenient self-hosted file sharing with resumable uploads (GPL-3.0+)." },
  { name: "Spacebar", mainCategory: "Networking & Infrastructure", categorySlug: "networking-infrastructure", subcategory: "Self-Hosted Chat Platforms", knownRepo: "spacebarchat/server", note: "Free, open-source full-stack re-implementation of Discord (AGPL-3.0)." },
  { name: "Handwrite", mainCategory: "Design & Creative", categorySlug: "design-creative", subcategory: "Fonts & Typography", knownRepo: "yashlamba/handwrite", knownWebsite: "https://pypi.org/project/handwrite/", note: "Generate custom fonts from your handwriting samples (MIT)." },

  // Batch 14 — Founder screenshot picks (all verified via live web search; commercial macOS/SaaS tools separated from OSS)
  { name: "pdf-inspector", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "PDF Parsing & Markdown", knownRepo: "firecrawl/pdf-inspector", knownWebsite: "https://firecrawl.github.io/pdf-inspector", note: "Rust-powered PDF classifier & Markdown converter by Firecrawl (MIT)." },
  { name: "tdf", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Terminal PDF Viewers", knownRepo: "itsjunetime/tdf", note: "Terminal-based PDF viewer in Rust/ratatui (AGPL-3.0; contributions MPL-2.0)." },
  { name: "jcode", mainCategory: "AI & Machine Learning", categorySlug: "ai-ml", subcategory: "AI Coding Agents", knownRepo: "jcode-sh/jcode", knownWebsite: "https://jcode.sh", note: "Open-source terminal coding agent written in Rust (MIT); verify exact GitHub org slug on API refresh." },
  { name: "Neon", mainCategory: "Data & Databases", categorySlug: "data-databases", subcategory: "Serverless Postgres", knownRepo: "neondatabase/neon", knownWebsite: "https://neon.com", note: "Serverless Postgres with instant branching (Apache-2.0)." },
  { name: "Superset (Paradev)", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "AI Agent Workspaces", knownRepo: "ParadevAI/Paradev", knownWebsite: "https://superset.sh", note: "Run coding agents in parallel in isolated Git worktrees (formerly superset-sh/superset; shifted from ELv2 to MIT)." },
  { name: "MicroKit", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "React Microinteractions", knownRepo: "henriquegpb/microkit", knownWebsite: "https://microkit.co", note: "43 copy-paste React and CSS microinteractions (MIT)." },
  { name: "Cue", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UI Component Prompts (Commercial)", knownWebsite: "https://cuedesign.space", missingSourceReason: "Curated Awwwards-tier component & prompt library (Cursor/v0/Claude) — keep separate from OSS catalogue. (Instagram slide had a microkit.co link typo.)" },
  { name: "Runable", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI App Builders (Commercial)", knownWebsite: "https://runable.com", missingSourceReason: "Commercial AI agent platform for building sites, decks, and content — not OSS." },
  { name: "Blink", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI App Builders (Commercial)", knownWebsite: "https://blink.new", missingSourceReason: "Commercial prompt-to-fullstack-app platform — not OSS." },
  { name: "Neuform", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI Design Systems (Commercial)", knownWebsite: "https://neuform.ai", missingSourceReason: "Commercial prompt-to-HTML landing page & design system platform — not OSS." },
  { name: "Amicro", mainCategory: "Web Development", categorySlug: "web-development", subcategory: "React Micro-Transitions", knownRepo: "Subhan-code/Amicro--Micro-transitions-", knownWebsite: "https://amicro.vercel.app", note: "Curated React micro-transitions and interaction components (MIT)." },
  { name: "Wallspace", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "macOS Apps (Commercial)", knownWebsite: "https://wallspace.app", missingSourceReason: "Proprietary native Swift live wallpaper app for macOS — no public OSS repo." },
  { name: "Orbit (Subscription Tracker)", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "Finance & Subscription Apps (Commercial)", knownWebsite: "https://tryorbit.com", missingSourceReason: "Commercial subscription tracker app (distinct product from OrbitFinds) — not OSS." },
  { name: "DisplayBuddy", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "macOS Apps (Commercial)", knownWebsite: "https://displaybuddy.app", missingSourceReason: "Proprietary external monitor control app for Mac/Windows — not OSS." },
  { name: "PinVari", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "AI DevTools (Commercial)", knownWebsite: "https://pinvari.com", missingSourceReason: "Commercial $29 macOS point-and-speak bug capture tool for Claude Code/Cursor — not OSS." },

  // Batch 15 (Final founder hand-pick batch; refero.design deduplicated)
  { name: "Hold My Lid", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "macOS Apps (Commercial)", knownWebsite: "https://holdmylid.app", missingSourceReason: "Proprietary macOS menu bar utility to keep Mac awake for coding agents (shobhit99/holdmylid-releases hosts binaries only)." },
  { name: "Slashit App", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "macOS Apps (Commercial)", knownWebsite: "https://slashit.app", missingSourceReason: "Commercial text expander with AI sentence rewriter & clipboard history — not OSS." },
  { name: "Appshots", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Inspiration Galleries (Commercial)", knownWebsite: "https://appshots.design", missingSourceReason: "Commercial UX design research gallery (distinct from unrelated OSS appshots screenshot generators)." },
  { name: "Screensdesign", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Inspiration & Agent Skills", knownRepo: "screensdesign-com/screensdesign-agent-skill", knownWebsite: "https://screensdesign.com", note: "Commercial mobile UI & revenue database; public companion agent skill repo on GitHub." },
  { name: "Page Flows", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Inspiration Galleries (Commercial)", knownWebsite: "https://pageflows.com", missingSourceReason: "Commercial UI/UX user flow recording library — not OSS." },
  { name: "Gummble", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Reference & MCP", knownRepo: "gummble/gummble-mcp-server", knownWebsite: "https://gummble.com", note: "Commercial 300k+ UI pattern library (Mobbin alternative); official MCP server repo on GitHub." },
  { name: "Collect UI", mainCategory: "Free Developer Resources", categorySlug: "free-services", subcategory: "UX Inspiration Galleries", knownWebsite: "https://collectui.com", missingSourceReason: "Daily UI inspiration web gallery — reference resource, not an OSS repo." },
  { name: "Revyl", mainCategory: "Mobile Applications", categorySlug: "mobile-apps", subcategory: "Mobile Testing & Simulators", knownRepo: "RevylAI/revyl-cli", knownWebsite: "https://revyl.com", note: "Mobile app runtime mapping & verification platform with public CLI/action repos under RevylAI." },
  { name: "Gitilla", mainCategory: "Developer Tools", categorySlug: "developer-tools", subcategory: "Git Clients", knownRepo: "gitilla/gitilla", note: "Cross-platform desktop Git client built with Tauri 2, Rust, and React (line-level staging, commit graph, GitLab pipelines, session undo)." },
];

const CATEGORY_META: Array<{ slug: string; name: string; target: number; queries: Array<{ q: string; sub: string; type: OrbitFindsRecord["projectType"] }> }> = [
  {
    slug: "gaming",
    name: "Gaming",
    target: 24,
    queries: [
      { q: "HeroicGamesLauncher/Heroic-Games-Launcher", sub: "Game Launchers", type: "game_tool" },
      { q: "lutris/lutris", sub: "Game Library Managers", type: "game_tool" },
      { q: "PrismLauncher/PrismLauncher", sub: "Minecraft Launchers", type: "game_tool" },
      { q: "JosefNemec/Playnite", sub: "Game Library Managers", type: "game_tool" },
      { q: "godotengine/godot", sub: "Game Engines", type: "game_tool" },
      { q: "bevyengine/bevy", sub: "Game Engines", type: "game_tool" },
      { q: "libretro/RetroArch", sub: "Emulators", type: "game_tool" },
      { q: "PCSX2/pcsx2", sub: "Emulators", type: "game_tool" },
      { q: "dolphin-emu/dolphin", sub: "Emulators", type: "game_tool" },
      { q: "flightlessmango/MangoHud", sub: "Gaming Overlays", type: "game_tool" },
      { q: "FeralInteractive/gamemode", sub: "Performance Utilities", type: "game_tool" },
      { q: "mtkennerly/ludusavi", sub: "Save-Game Managers", type: "game_tool" },
      { q: "pterodactyl/panel", sub: "Game Server Management", type: "game_tool" },
      { q: "veloren/veloren", sub: "Open-Source Games", type: "game_tool" },
      { q: "Mindustry", sub: "Open-Source Games", type: "game_tool" },
      { q: "Anuken/Mindustry", sub: "Open-Source Games", type: "game_tool" },
      { q: "luanti-org/luanti", sub: "Open-Source Games", type: "game_tool" },
      { q: "modorganizer2/modorganizer", sub: "Mod Managers", type: "game_tool" },
      { q: "Nexus-Mods/Vortex", sub: "Mod Managers", type: "game_tool" },
      { q: "BepInEx/BepInEx", sub: "Game Modding Tools", type: "game_tool" },
    ],
  },
  {
    slug: "developer-tools",
    name: "Developer Tools",
    target: 18,
    queries: [
      { q: "VSCodium/vscodium", sub: "Code Editors", type: "oss" },
      { q: "zed-industries/zed", sub: "Code Editors", type: "oss" },
      { q: "neovim/neovim", sub: "Code Editors", type: "oss" },
      { q: "usebruno/bruno", sub: "API Testing Tools", type: "oss" },
      { q: "hoppscotch/hoppscotch", sub: "API Testing Tools", type: "oss" },
      { q: "beekeeper-studio/beekeeper-studio", sub: "Database Clients", type: "oss" },
      { q: "jesseduffield/lazygit", sub: "Git Clients", type: "oss" },
      { q: "ghostty-org/ghostty", sub: "Terminal Emulators", type: "oss" },
      { q: "biomejs/biome", sub: "Formatters & Linters", type: "oss" },
      { q: "BurntSushi/ripgrep", sub: "CLI Utilities", type: "oss" },
    ],
  },
  {
    slug: "cybersecurity",
    name: "Cybersecurity",
    target: 15,
    queries: [
      { q: "nmap/nmap", sub: "Network Scanners", type: "security_tool" },
      { q: "projectdiscovery/nuclei", sub: "Vulnerability Assessment", type: "security_tool" },
      { q: "projectdiscovery/subfinder", sub: "DNS & Recon", type: "security_tool" },
      { q: "wazuh/wazuh", sub: "SIEM Tools", type: "security_tool" },
      { q: "zaproxy/zaproxy", sub: "Web Security", type: "security_tool" },
      { q: "gitleaks/gitleaks", sub: "Secret Scanning", type: "security_tool" },
      { q: "crowdsecurity/crowdsec", sub: "Security Monitoring", type: "security_tool" },
      { q: "keepassxreboot/keepassxc", sub: "Password Managers", type: "security_tool" },
      { q: "wireshark/wireshark", sub: "Network Analysis", type: "security_tool" },
      { q: "trufflesecurity/trufflehog", sub: "Secret Scanning", type: "security_tool" },
    ],
  },
  {
    slug: "ai-ml",
    name: "AI & Machine Learning",
    target: 15,
    queries: [
      { q: "ollama/ollama", sub: "LLM Runtimes", type: "ai" },
      { q: "ggml-org/llama.cpp", sub: "LLM Inference", type: "ai" },
      { q: "open-webui/open-webui", sub: "Local AI Applications", type: "ai" },
      { q: "langgenius/dify", sub: "AI Workflow Automation", type: "ai" },
      { q: "vllm-project/vllm", sub: "LLM Serving", type: "ai" },
      { q: "qdrant/qdrant", sub: "Vector Databases", type: "ai" },
      { q: "modelcontextprotocol/servers", sub: "MCP Servers", type: "ai" },
      { q: "microsoft/markitdown", sub: "AI Document Utilities", type: "ai" },
    ],
  },
  {
    slug: "linux-os",
    name: "Operating Systems & Linux",
    target: 12,
    queries: [
      { q: "hyprwm/Hyprland", sub: "Window Managers", type: "oss" },
      { q: "aristocratos/btop", sub: "System Monitoring", type: "oss" },
      { q: "fastfetch-cli/fastfetch", sub: "System Utilities", type: "oss" },
      { q: "sxyazi/yazi", sub: "File Managers", type: "oss" },
      { q: "ValveSoftware/Proton", sub: "Linux Gaming Tools", type: "oss" },
      { q: "ventoy/Ventoy", sub: "Bootloaders & USB Tools", type: "oss" },
    ],
  },
  {
    slug: "productivity",
    name: "Productivity",
    target: 12,
    queries: [
      { q: "logseq/logseq", sub: "Knowledge Management", type: "oss" },
      { q: "AppFlowy-IO/AppFlowy", sub: "Project Management", type: "oss" },
      { q: "makeplane/plane", sub: "Project Management", type: "oss" },
      { q: "usememos/memos", sub: "Note-Taking", type: "oss" },
      { q: "blinko-space/blinko", sub: "Note-Taking", type: "oss" },
      { q: "toeverything/AFFiNE", sub: "Knowledge Management", type: "oss" },
    ],
  },
  {
    slug: "design-creative",
    name: "Design & Creative",
    target: 12,
    queries: [
      { q: "blender/blender", sub: "3D Modelling", type: "oss" },
      { q: "obsproject/obs-studio", sub: "Screen Recording & Streaming", type: "oss" },
      { q: "excalidraw/excalidraw", sub: "Whiteboarding & Diagrams", type: "oss" },
      { q: "KDE/krita", sub: "Digital Painting", type: "oss" },
      { q: "audacity/audacity", sub: "Audio Editing", type: "oss" },
      { q: "FreeCAD/FreeCAD", sub: "CAD Tools", type: "oss" },
    ],
  },
  {
    slug: "networking-infrastructure",
    name: "Networking & Infrastructure",
    target: 12,
    queries: [
      { q: "louislam/uptime-kuma", sub: "Server Monitoring", type: "oss" },
      { q: "traefik/traefik", sub: "Reverse Proxies", type: "oss" },
      { q: "caddyserver/caddy", sub: "Web Servers & Proxies", type: "oss" },
      { q: "coollabsio/coolify", sub: "Self-Hosted PaaS", type: "oss" },
      { q: "netbox-community/netbox", sub: "DNS & IPAM", type: "oss" },
      { q: "garethgeorge/backrest", sub: "Backup Utilities", type: "oss" },
    ],
  },
  {
    slug: "web-development",
    name: "Web Development",
    target: 12,
    queries: [
      { q: "vercel/next.js", sub: "Full-Stack Frameworks", type: "oss" },
      { q: "fastify/fastify", sub: "Backend Frameworks", type: "oss" },
      { q: "tailwindlabs/tailwindcss", sub: "CSS Frameworks", type: "oss" },
      { q: "shadcn-ui/ui", sub: "UI Component Libraries", type: "oss" },
      { q: "vitejs/vite", sub: "Build Tools", type: "oss" },
      { q: "directus/directus", sub: "CMS Platforms", type: "oss" },
    ],
  },
  {
    slug: "mobile-apps",
    name: "Mobile Applications",
    target: 10,
    queries: [
      { q: "localsend/localsend", sub: "Mobile Utilities", type: "app" },
      { q: "FossifyOrg/Gallery", sub: "Privacy Applications", type: "app" },
      { q: "brave/brave-browser", sub: "Privacy Browsers", type: "app" },
      { q: "immich-app/immich", sub: "Photo Backup", type: "app" },
      { q: "bitwarden/clients", sub: "Password Managers", type: "app" },
    ],
  },
  {
    slug: "data-databases",
    name: "Data & Databases",
    target: 10,
    queries: [
      { q: "duckdb/duckdb", sub: "Analytics Databases", type: "oss" },
      { q: "dragonflydb/dragonfly", sub: "NoSQL & Cache", type: "oss" },
      { q: "ClickHouse/ClickHouse", sub: "Time-Series & OLAP", type: "oss" },
      { q: "drawdb-io/drawdb", sub: "Schema Visualization", type: "oss" },
      { q: "PeerDB-io/peerdb", sub: "ETL & CDC Pipelines", type: "oss" },
    ],
  },
  {
    slug: "free-services",
    name: "Free Developer Resources",
    target: 10,
    queries: [
      { q: "public-apis/public-apis", sub: "Free APIs", type: "free_service" },
      { q: "ripienaar/free-for-dev", sub: "Free Cloud Tiers", type: "free_service" },
      { q: "stackryze/FreeDomains", sub: "Free Subdomains", type: "free_service" },
      { q: "awesome-selfhosted/awesome-selfhosted", sub: "Curated Directories", type: "free_service" },
    ],
  },
];

const ALTERNATIVES = [
  { originalProduct: "Visual Studio Code", alternativeSlug: "vscodium", category: "Code Editors", similarities: ["Same extension model", "IntelliSense & debugging"], differences: ["Telemetry disabled", "Pure MIT binaries"], platforms: ["Windows", "macOS", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/VSCodium/vscodium" },
  { originalProduct: "Visual Studio Code", alternativeSlug: "zed", category: "Code Editors", similarities: ["Fast code navigation", "LSP support"], differences: ["GPU-accelerated Rust engine", "Built-in multiplayer"], platforms: ["macOS", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/zed-industries/zed" },
  { originalProduct: "Postman", alternativeSlug: "bruno", category: "API Testing Tools", similarities: ["REST & GraphQL collections", "Environment variables"], differences: ["Plain-text Git-friendly files", "Offline-first, no cloud sync required"], platforms: ["Windows", "macOS", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/usebruno/bruno" },
  { originalProduct: "Postman", alternativeSlug: "hoppscotch", category: "API Testing Tools", similarities: ["API testing workspace", "Team collections"], differences: ["Self-hostable web app", "Lightweight open-source UI"], platforms: ["Web", "Docker", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/hoppscotch/hoppscotch" },
  { originalProduct: "Epic Games Launcher", alternativeSlug: "heroic-games-launcher", category: "Game Launchers", similarities: ["Launches Epic & GOG libraries", "Cloud saves"], differences: ["Native Linux & macOS support", "Wine/Proton management"], platforms: ["Linux", "Windows", "macOS"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/HeroicGamesLauncher/Heroic-Games-Launcher" },
  { originalProduct: "Steam / Multiple Launchers", alternativeSlug: "lutris", category: "Game Library Managers", similarities: ["Unified game library", "Launch scripts"], differences: ["Open-source Linux-first runner orchestration"], platforms: ["Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/lutris/lutris" },
  { originalProduct: "Figma", alternativeSlug: "penpot", category: "UI Design", similarities: ["Collaborative prototyping", "Design systems & components"], differences: ["Open web standards (SVG/CSS)", "Self-hostable"], platforms: ["Web", "Docker", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/penpot/penpot" },
  { originalProduct: "Notion", alternativeSlug: "appflowy", category: "Productivity", similarities: ["Blocks, docs, kanban databases"], differences: ["Local-first Rust/Flutter architecture", "Self-hostable"], platforms: ["Windows", "macOS", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/AppFlowy-IO/AppFlowy" },
  { originalProduct: "Datadog", alternativeSlug: "signoz", category: "Observability", similarities: ["APM, logs, traces, metrics"], differences: ["OpenTelemetry-native", "Self-hostable on ClickHouse"], platforms: ["Web", "Docker", "Linux"], pricing: "Freemium", openSource: true, evidenceUrl: "https://github.com/SigNoz/signoz" },
  { originalProduct: "Windows Task Manager", alternativeSlug: "argus", category: "System Monitoring", similarities: ["Process list & live CPU/RAM graphs"], differences: ["30-day history, CPU temps, disk health, port lookup"], platforms: ["Windows"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/Ray-lea/Argus" },
  { originalProduct: "Adobe Photoshop / Topaz Gigapixel", alternativeSlug: "upscayl", category: "AI Image Editors", similarities: ["AI image upscaling"], differences: ["Free offline desktop upscaling using NCNN/Vulkan"], platforms: ["Windows", "macOS", "Linux"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/upscayl/upscayl" },
  { originalProduct: "Google Photos", alternativeSlug: "immich", category: "Photo Backup", similarities: ["Mobile auto-backup & semantic search"], differences: ["100% self-hosted on your hardware"], platforms: ["Web", "Docker", "iOS", "Android"], pricing: "Free", openSource: true, evidenceUrl: "https://github.com/immich-app/immich" },
];

function csvEscape(v: string | number | boolean | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function fetchRepo(fullName: string, token?: string): Promise<GitHubRepoRaw | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OrbitFinds-ResearchBot/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com/repos/${fullName}`, { headers });
  if (!res.ok) return null;
  return (await res.json()) as GitHubRepoRaw;
}

async function searchBestRepo(query: string, token?: string): Promise<GitHubRepoRaw | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OrbitFinds-ResearchBot/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=3`;
  const res = await fetch(url, { headers });
  if (!res.ok) return null;
  const json = (await res.json()) as { items?: GitHubRepoRaw[] };
  return json.items?.[0] || null;
}

function buildRecordFromRepo(
  repo: GitHubRepoRaw,
  meta: {
    name?: string;
    mainCategory: string;
    categorySlug: string;
    subcategory: string;
    projectType: OrbitFindsRecord["projectType"];
    founder_nominated: boolean;
    discovery_source: OrbitFindsRecord["discovery_source"];
    knownWebsite?: string;
    note?: string;
  },
  nowIso: string
): { record: OrbitFindsRecord; findings: SecurityFinding[] } {
  const spdxId = repo.license?.spdx_id ?? null;
  const licenceClass = classifyLicence(spdxId, repo.license?.name);
  const maint = assessMaintenance(repo.pushed_at, repo.archived);
  const findings: SecurityFinding[] = [];
  const unresolved: string[] = [];

  if (licenceClass === "NO_LICENCE") {
    findings.push({
      projectSlug: slugify(meta.name || repo.name),
      findingType: "missing_licence",
      severity: "medium",
      explanation: "No standard OSI licence detected via GitHub API; cannot auto-approve as open-source.",
      evidenceUrl: repo.html_url,
      detectedAt: nowIso,
      reviewDate: nowIso,
      status: "needs_review",
      confidence: "high",
    });
    unresolved.push("Licence missing or ambiguous — manual licence check required.");
  } else if (licenceClass === "SOURCE_AVAILABLE" || licenceClass === "CUSTOM") {
    findings.push({
      projectSlug: slugify(meta.name || repo.name),
      findingType: "non_osi_licence",
      severity: "low",
      explanation: `Detected non-OSI / custom licence (${repo.license?.name || spdxId || "custom"}); check commercial restrictions.`,
      evidenceUrl: repo.html_url,
      detectedAt: nowIso,
      reviewDate: nowIso,
      status: "needs_review",
      confidence: "medium",
    });
    unresolved.push("Non-OSI or custom licence requires review before labeling as open-source.");
  }

  if (repo.archived) {
    findings.push({
      projectSlug: slugify(meta.name || repo.name),
      findingType: "archived_repository",
      severity: "low",
      explanation: "Repository is archived on GitHub; verify whether a maintained fork exists.",
      evidenceUrl: repo.html_url,
      detectedAt: nowIso,
      reviewDate: nowIso,
      status: "open",
      confidence: "high",
    });
  } else if (maint === "stale") {
    findings.push({
      projectSlug: slugify(meta.name || repo.name),
      findingType: "stale_maintenance",
      severity: "low",
      explanation: `Last push was ${repo.pushed_at}; review maintenance status.`,
      evidenceUrl: repo.html_url,
      detectedAt: nowIso,
      reviewDate: nowIso,
      status: "open",
      confidence: "high",
    });
  }

  if (meta.note) unresolved.push(meta.note);

  let securityStatus: SecurityStatus = "VERIFIED";
  let verificationStatus: OrbitFindsRecord["verification_status"] = "VERIFIED";
  let curationStatus: OrbitFindsRecord["curation_status"] = meta.founder_nominated ? "pending_review" : "verified";

  if (findings.some((f) => f.findingType === "missing_licence" || f.findingType === "non_osi_licence")) {
    securityStatus = "CAUTION";
    verificationStatus = "CAUTION";
    curationStatus = "caution";
  } else if (repo.archived || maint === "stale") {
    securityStatus = "CAUTION";
    verificationStatus = "CAUTION";
    curationStatus = "caution";
  }

  const slug = slugify(meta.name || repo.name);
  const record: OrbitFindsRecord = {
    id: `of-${slug}`,
    name: meta.name || repo.name,
    slug,
    owner: repo.owner.login,
    repositoryUrl: repo.html_url,
    officialWebsite: meta.knownWebsite || repo.homepage || null,
    readmeUrl: `${repo.html_url}/blob/${repo.default_branch}/README.md`,
    documentationUrl: meta.knownWebsite || repo.homepage || null,
    description: repo.description || null,
    mainCategory: meta.mainCategory,
    categorySlug: meta.categorySlug,
    subcategory: meta.subcategory,
    projectType: meta.projectType,
    tags: Array.from(new Set([meta.subcategory, ...(repo.topics || []).slice(0, 5)])),
    languages: repo.language ? [repo.language] : [],
    licence: {
      spdxId,
      name: repo.license?.name ?? null,
      classification: licenceClass,
      verifiedFromRepo: Boolean(repo.license),
    },
    supportedPlatforms: inferPlatforms(repo, meta.subcategory),
    latestRelease: null,
    createdAt: repo.created_at,
    lastUpdatedAt: repo.pushed_at,
    archived: repo.archived,
    fork: repo.fork,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    founder_nominated: meta.founder_nominated,
    discovery_source: meta.discovery_source,
    curation_status: curationStatus,
    security_status: securityStatus,
    verification_status: verificationStatus,
    qualityAssessment: {
      licenceClarity: licenceClass === "OSI_APPROVED" ? "high" : licenceClass === "NO_LICENCE" ? "low" : "medium",
      maintenanceStatus: maint,
      documentationPresent: Boolean(repo.homepage || repo.description),
      notes: "Metadata verified via official GitHub REST API. Static binary/CVE audit not yet executed.",
    },
    evidenceUrls: [repo.html_url, ...(repo.homepage ? [repo.homepage] : [])],
    unresolvedQuestions: unresolved,
    lastVerifiedAt: nowIso,
  };

  return { record, findings };
}

async function main() {
  const config = loadConfig();
  const token = config.githubToken;
  const nowIso = new Date().toISOString();
  const outDir = path.resolve(process.cwd(), "..", "data", "orbitfinds");
  const projectsDir = path.join(outDir, "projects");
  await mkdir(projectsDir, { recursive: true });

  const masterMap = new Map<string, OrbitFindsRecord>();
  const allFindings: SecurityFinding[] = [];
  const duplicates: Array<{ name: string; repoUrl: string; keptSlug: string }> = [];
  const rejectedOrUnresolved: Array<{ name: string; reason: string; status: string }> = [
    {
      name: "Adescargar.Net",
      reason: "Unofficial modded/pirated APK download portal (lists Spotify Premium, MovieBox, CapCut Pro). Rejected under OrbitFinds security and copyright policy.",
      status: "REJECTED",
    },
  ];

  console.log(`[orbitfinds] Verifying ${FOUNDER_NOMINATED.length} founder-nominated candidates...`);

  for (const cand of FOUNDER_NOMINATED) {
    if (cand.missingSourceReason) {
      const slug = slugify(cand.name);
      const stub: OrbitFindsRecord = {
        id: `of-${slug}`,
        name: cand.name,
        slug,
        owner: null,
        repositoryUrl: null,
        officialWebsite: cand.knownWebsite || null,
        readmeUrl: null,
        documentationUrl: null,
        description: null,
        mainCategory: cand.mainCategory,
        categorySlug: cand.categorySlug,
        subcategory: cand.subcategory,
        projectType: cand.categorySlug === "gaming" ? "game_tool" : "oss",
        tags: [cand.subcategory, "Needs Source URL"],
        languages: [],
        licence: { spdxId: null, name: null, classification: "UNKNOWN", verifiedFromRepo: false },
        supportedPlatforms: [],
        latestRelease: null,
        createdAt: null,
        lastUpdatedAt: null,
        archived: false,
        fork: false,
        stars: 0,
        forks: 0,
        founder_nominated: true,
        discovery_source: "founder_submission",
        curation_status: "under_review",
        security_status: "UNDER_REVIEW",
        verification_status: "UNDER_REVIEW",
        qualityAssessment: {
          licenceClarity: "low",
          maintenanceStatus: "unknown",
          documentationPresent: false,
          notes: cand.missingSourceReason,
        },
        evidenceUrls: [],
        unresolvedQuestions: [cand.missingSourceReason],
        lastVerifiedAt: nowIso,
      };
      masterMap.set(slug, stub);
      allFindings.push({
        projectSlug: slug,
        findingType: "missing_url",
        severity: "medium",
        explanation: cand.missingSourceReason,
        evidenceUrl: null,
        detectedAt: nowIso,
        reviewDate: nowIso,
        status: "needs_review",
        confidence: "high",
      });
      rejectedOrUnresolved.push({ name: cand.name, reason: cand.missingSourceReason, status: "UNDER_REVIEW" });
      console.log(`  [founder:awaiting-link] ${cand.name}`);
      continue;
    }

    let repo: GitHubRepoRaw | null = null;
    if (cand.knownRepo) {
      repo = await fetchRepo(cand.knownRepo, token);
    }
    if (!repo && cand.searchQuery) {
      repo = await searchBestRepo(cand.searchQuery, token);
    }

    if (!repo) {
      const slug = slugify(cand.name);
      const repoUrl = cand.knownRepo ? `https://github.com/${cand.knownRepo}` : null;
      const stub: OrbitFindsRecord = {
        id: `of-${slug}`,
        name: cand.name,
        slug,
        owner: cand.knownRepo ? cand.knownRepo.split("/")[0] : null,
        repositoryUrl: repoUrl,
        officialWebsite: cand.knownWebsite || null,
        readmeUrl: repoUrl ? `${repoUrl}#readme` : null,
        documentationUrl: cand.knownWebsite || null,
        description: cand.note || null,
        mainCategory: cand.mainCategory,
        categorySlug: cand.categorySlug,
        subcategory: cand.subcategory,
        projectType: cand.categorySlug === "gaming" ? "game_tool" : cand.categorySlug === "ai-ml" ? "ai" : "oss",
        tags: [cand.subcategory, "Founder Pick"],
        languages: [],
        licence: { spdxId: null, name: null, classification: "UNKNOWN", verifiedFromRepo: false },
        supportedPlatforms: [],
        latestRelease: null,
        createdAt: null,
        lastUpdatedAt: null,
        archived: false,
        fork: false,
        stars: 0,
        forks: 0,
        founder_nominated: true,
        discovery_source: "founder_submission",
        curation_status: "pending_review",
        security_status: "UNDER_REVIEW",
        verification_status: "UNDER_REVIEW",
        qualityAssessment: {
          licenceClarity: "low",
          maintenanceStatus: "unknown",
          documentationPresent: Boolean(cand.knownWebsite || repoUrl),
          notes: repoUrl
            ? "Official repository identified via web research; live GitHub API enrichment pending rate-limit reset or GITHUB_TOKEN."
            : "No confident GitHub repository match found via API search; retained for manual source confirmation.",
        },
        evidenceUrls: [...(repoUrl ? [repoUrl] : []), ...(cand.knownWebsite ? [cand.knownWebsite] : [])],
        unresolvedQuestions: [
          ...(cand.note ? [cand.note] : []),
          repoUrl
            ? "Re-run with GITHUB_TOKEN to fetch live stars, licence SPDX ID, and commit timestamp."
            : "Confirm exact official GitHub repository URL and licence.",
        ],
        lastVerifiedAt: nowIso,
      };
      masterMap.set(slug, stub);
      rejectedOrUnresolved.push({
        name: cand.name,
        reason: repoUrl ? "Identified repo URL; awaiting GitHub API enrichment (rate limit)" : "Repository not auto-resolved",
        status: "UNDER_REVIEW",
      });
      console.log(`  [founder:pending-api] ${cand.name}${repoUrl ? ` -> ${cand.knownRepo}` : ""}`);
      continue;
    }

    const { record, findings } = buildRecordFromRepo(
      repo,
      {
        name: cand.name,
        mainCategory: cand.mainCategory,
        categorySlug: cand.categorySlug,
        subcategory: cand.subcategory,
        projectType: cand.categorySlug === "gaming" ? "game_tool" : cand.categorySlug === "ai-ml" ? "ai" : "oss",
        founder_nominated: true,
        discovery_source: "founder_submission",
        knownWebsite: cand.knownWebsite,
        note: cand.note,
      },
      nowIso
    );
    masterMap.set(record.slug, record);
    allFindings.push(...findings);
    console.log(`  [founder:ok] ${cand.name} -> ${repo.full_name} (licence=${record.licence.spdxId || "none"}, stars=${repo.stargazers_count})`);
  }

  console.log(`[orbitfinds] Verifying live category datasets across ${CATEGORY_META.length} categories...`);
  for (const cat of CATEGORY_META) {
    for (const item of cat.queries) {
      if (!item.q.includes("/")) continue;
      const repo = await fetchRepo(item.q, token);
      if (!repo) {
        console.log(`  [cat:skip] ${item.q} (not found or rate-limited)`);
        continue;
      }
      const keySlug = slugify(repo.name);
      const existing = [...masterMap.values()].find(
        (r) => r.repositoryUrl && r.repositoryUrl.toLowerCase() === repo.html_url.toLowerCase()
      );
      if (existing) {
        duplicates.push({ name: repo.full_name, repoUrl: repo.html_url, keptSlug: existing.slug });
        continue;
      }
      const { record, findings } = buildRecordFromRepo(
        repo,
        {
          mainCategory: cat.name,
          categorySlug: cat.slug,
          subcategory: item.sub,
          projectType: item.type,
          founder_nominated: false,
          discovery_source: "github_search",
        },
        nowIso
      );
      masterMap.set(keySlug, record);
      allFindings.push(...findings);
      console.log(`  [cat:${cat.slug}] ${repo.full_name} (${record.licence.spdxId || "no-licence"})`);
    }
  }

  const allProjects = [...masterMap.values()];
  const byCategory: Record<string, OrbitFindsRecord[]> = {};
  for (const cat of CATEGORY_META) byCategory[cat.slug] = [];
  for (const p of allProjects) {
    if (!byCategory[p.categorySlug]) byCategory[p.categorySlug] = [];
    byCategory[p.categorySlug].push(p);
  }

  for (const cat of CATEGORY_META) {
    await writeFile(path.join(projectsDir, `${cat.slug}.json`), JSON.stringify(byCategory[cat.slug] || [], null, 2), "utf8");
  }

  const founderList = allProjects.filter((p) => p.founder_nominated);
  const tagCounts = new Map<string, number>();
  for (const p of allProjects) {
    for (const t of p.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
  }

  const verificationReports = allProjects.map((p) => ({
    projectSlug: p.slug,
    name: p.name,
    founder_nominated: p.founder_nominated,
    repositoryUrl: p.repositoryUrl,
    licence: p.licence,
    verification_status: p.verification_status,
    security_status: p.security_status,
    maintenanceStatus: p.qualityAssessment.maintenanceStatus,
    evidenceUrls: p.evidenceUrls,
    unresolvedQuestions: p.unresolvedQuestions,
    lastVerifiedAt: p.lastVerifiedAt,
  }));

  const summary = {
    generatedAt: nowIso,
    totalDiscovered: allProjects.length + duplicates.length,
    totalUniqueProjects: allProjects.length,
    founderNominatedCount: founderList.length,
    verifiedCount: allProjects.filter((p) => p.verification_status === "VERIFIED").length,
    cautionCount: allProjects.filter((p) => p.verification_status === "CAUTION").length,
    underReviewCount: allProjects.filter((p) => p.verification_status === "UNDER_REVIEW").length,
    rejectedCount: allProjects.filter((p) => p.verification_status === "REJECTED").length,
    missingLicenceCount: allProjects.filter((p) => p.licence.classification === "NO_LICENCE" || p.licence.classification === "UNKNOWN").length,
    duplicatesSkipped: duplicates.length,
    securityFindingsCount: allFindings.length,
    alternativesCount: ALTERNATIVES.length,
    categoryCounts: Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, v.length])),
    note: `${founderList.length} founder-nominated entries (${allProjects.filter((p) => p.founder_nominated && p.repositoryUrl).length} with verified GitHub repos, ${allProjects.filter((p) => p.founder_nominated && !p.repositoryUrl).length} proprietary/reference/awaiting-link separated from OSS). Add a fine-grained GITHUB_TOKEN in backend/.env to bypass the 60 req/hr unauthenticated limit and live-enrich all stars, SPDX licences, and 12 categories in one pass.`,
  };

  await writeFile(path.join(outDir, "master-projects.json"), JSON.stringify(allProjects, null, 2), "utf8");
  await writeFile(path.join(outDir, "founder-nominated.json"), JSON.stringify(founderList, null, 2), "utf8");
  await writeFile(path.join(outDir, "categories.json"), JSON.stringify(CATEGORY_META.map((c) => ({ slug: c.slug, name: c.name, count: (byCategory[c.slug] || []).length })), null, 2), "utf8");
  await writeFile(path.join(outDir, "tags.json"), JSON.stringify([...tagCounts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count), null, 2), "utf8");
  await writeFile(path.join(outDir, "alternatives.json"), JSON.stringify(ALTERNATIVES, null, 2), "utf8");
  await writeFile(path.join(outDir, "verification-reports.json"), JSON.stringify(verificationReports, null, 2), "utf8");
  await writeFile(path.join(outDir, "security-findings.json"), JSON.stringify(allFindings, null, 2), "utf8");
  await writeFile(path.join(outDir, "rejected-projects.json"), JSON.stringify(rejectedOrUnresolved, null, 2), "utf8");
  await writeFile(path.join(outDir, "duplicate-report.json"), JSON.stringify(duplicates, null, 2), "utf8");
  await writeFile(
    path.join(outDir, "research-sources.json"),
    JSON.stringify(
      [
        { source: "Founder Submissions & Screenshots", type: "manual_nomination", count: founderList.length },
        { source: "GitHub REST API (api.github.com)", type: "official_api", verified: true },
        { source: "Awesome Selfhosted / Public APIs / Free-for-Dev", type: "curated_registry", verified: true },
      ],
      null,
      2
    ),
    "utf8"
  );
  await writeFile(path.join(outDir, "import-report.json"), JSON.stringify(summary, null, 2), "utf8");

  const csvHeader = ["name", "slug", "category", "subcategory", "repositoryUrl", "officialWebsite", "licence", "licenceClass", "founder_nominated", "verification_status", "security_status", "stars", "maintenance"];
  const csvRows = [
    csvHeader.join(","),
    ...allProjects.map((p) =>
      [
        p.name,
        p.slug,
        p.mainCategory,
        p.subcategory,
        p.repositoryUrl,
        p.officialWebsite,
        p.licence.spdxId,
        p.licence.classification,
        p.founder_nominated,
        p.verification_status,
        p.security_status,
        p.stars,
        p.qualityAssessment.maintenanceStatus,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];
  await writeFile(path.join(outDir, "orbitfinds-review.csv"), csvRows.join("\n"), "utf8");

  console.log("\nOrbitFinds research dataset generated:", summary);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
