import type { AppConfig } from "../config/env.js";

export interface ParsedSearchIntent {
  keywords: string[];
  category?: string;
  pricing?: "Free" | "Freemium" | "Paid";
  hosting?: "Cloud" | "Self-hosted" | "Local";
  type?: "OSS" | "AI" | "API" | "Tool" | "Service" | "Extension";
  alternativeTo?: string;
  technologies: string[];
  usedLlm: boolean;
}

const STOPWORDS = new Set([
  "find", "me", "an", "a", "the", "for", "to", "with", "that", "which", "is",
  "are", "something", "like", "but", "and", "or", "my", "on", "in", "of", "best",
  "good", "tools", "tool", "software", "app", "apps", "project", "projects",
  "alternatives", "alternative", "alternate", "alt", "run", "runs", "give",
  "want", "need", "store", "save", "keep", "please", "can", "you", "help",
  "looking", "show", "i", "im", "smtg", "smth", "ala", "alla",
]);

const TYPO_AND_SLANG_MAP: Record<string, string> = {
  alrtenet: "alternative",
  alteneate: "alternative",
  altrenate: "alternative",
  alternatve: "alternative",
  altrnativ: "alternative",
  altrntv: "alternative",
  alternatv: "alternative",
  altrnt: "alternative",
  alternet: "alternative",
  alternat: "alternative",
  alternate: "alternative",
  alternates: "alternatives",
  alt: "alternative",
  alts: "alternatives",
  replcemnt: "replacement",
  simlar: "similar",
  ggogle: "google",
  gogle: "google",
  googel: "google",
  googl: "google",
  phtos: "photos",
  phto: "photo",
  foto: "photo",
  fotos: "photos",
  phots: "photos",
  pic: "photo",
  pics: "photos",
  pictures: "photos",
  smtg: "something",
  smth: "something",
  somethng: "something",
  domins: "domains",
  domin: "domain",
  dmn: "domain",
  subdomin: "subdomain",
  subdomins: "subdomains",
  "sky dive": "skydrive",
  skydive: "skydrive",
  "sky drive": "skydrive",
  "one drive": "onedrive",
  "google phtos": "google photos",
  "ggogle phtos": "google photos",
  "vs code": "vscode",
  "open sorce": "open source",
  opensrc: "open source",
  selfhost: "self-hosted",
  selfhosted: "self-hosted",
  vdo: "video",
  vid: "video",
  vids: "video",
  pwd: "password",
  passwrd: "password",
  mgr: "manager",
  mngr: "manager",
  gta6: "gta 6",
  gta5: "gta 5",
  "ps 5": "ps5",
  "ps 4": "ps4",
  "ps 3": "ps3",
  "ps 2": "ps2",
  gameing: "gaming",
  emulater: "emulator",
  emulatr: "emulator",
  lancher: "launcher",
  luncher: "launcher",
  portng: "porting",
  recomp: "recompilation",
  decomp: "decompilation",
  recompil: "recompilation",
};

const INTENT_CONCEPT_EXPANSIONS: Array<[RegExp, string[]]> = [
  [/\b(google\s*photos|photo\s*backup|store\s+(?:my\s+)?photos|save\s+(?:my\s+)?photos|photo\s+storage|gallery)\b/i, ["photo", "photos", "backup", "gallery", "immich"]],
  [/\b(skydrive|onedrive|google\s*drive|dropbox|cloud\s*storage|store\s+(?:my\s+)?files|file\s+storage)\b/i, ["cloud", "storage", "files", "backup", "share", "sync"]],
  [/\b(free\s+domains?|subdomains?|free\s+subdomains?|ddns|dynamic\s+dns)\b/i, ["domain", "domains", "subdomain", "subdomains", "dns", "freedoms"]],
  [/\b(crm|sales\s+pipeline|customer\s+relationship|lead\s+management|salesforce|hubspot)\b/i, ["crm", "customer", "sales", "contacts", "leads", "workspace"]],
  [/\b(screen\s*record|record\s+screen|screen\s+capture|loom)\b/i, ["screen", "recording", "video", "capture", "obs", "openscreen"]],
  [/\b(password\s*manager|1password|lastpass|bitwarden|vault)\b/i, ["password", "vault", "security", "bitwarden", "keepass"]],
  [/\b(figma|ui\s+design|vector\s+editor|prototyping)\b/i, ["design", "vector", "prototyping", "penpot", "graphite"]],
  [/\b(postman|insomnia|api\s+testing|api\s+client)\b/i, ["api", "testing", "bruno", "hoppscotch", "rest"]],
  [/\b(notion|obsidian|wiki|knowledge\s+base|notes)\b/i, ["notes", "wiki", "knowledge", "appflowy", "logseq", "memos"]],
  [/\b(discord|slack|team\s+chat|teams)\b/i, ["chat", "messaging", "teams", "discord", "spacebar", "communication"]],
  [/\b(whatsapp|telegram|signal|imessage|messenger|chat\s+app|private\s+chat|encrypted\s+chat|texting)\b/i, ["messaging", "chat", "encrypted", "signal", "matrix", "element", "communication", "whatsapp"]],
  [/\b(zoom|google\s*meet|facetime|video\s+call|video\s+conferenc)\b/i, ["video", "call", "meeting", "conferencing", "jitsi", "webrtc", "communication"]],
  [/\b(gmail|outlook|email\s+client|mail\s+server|proton\s*mail|thunderbird)\b/i, ["email", "mail", "smtp", "imap", "inbox", "webmail", "newsletter"]],
  [/\b(spotify|apple\s+music|music\s+player|music\s+stream|audio\s+player)\b/i, ["music", "audio", "player", "streaming", "aurral", "podcast"]],
  [/\b(youtube|netflix|media\s+server|movies|tv\s+shows|streaming\s+server)\b/i, ["media", "streaming", "video", "jellyfin", "movies", "player"]],
  [/\b(photoshop|image\s+editor|photo\s+editor|lightroom)\b/i, ["image", "editor", "painting", "gimp", "krita", "upscayl", "design"]],
  [/\b(illustrator|coreldraw|vector\s+graphics|svg\s+editor)\b/i, ["vector", "graphics", "svg", "graphite", "inkscape", "design"]],
  [/\b(airdrop|wetransfer|send\s+files|file\s+transfer|share\s+files)\b/i, ["file", "share", "transfer", "localsend", "sharry", "send"]],
  [/\b(excel|google\s*sheets|spreadsheet|airtable)\b/i, ["spreadsheet", "table", "database", "baserow", "nocodb", "sheets"]],
  [/\b(jira|trello|asana|linear|project\s+management|task\s+tracker|kanban)\b/i, ["project", "management", "tasks", "kanban", "plane", "issue"]],
  [/\b(google\s*analytics|mixpanel|plausible|web\s+analytics)\b/i, ["analytics", "metrics", "privacy", "umami", "plausible", "dashboard"]],
  [/\b(docusign|hellosign|e-?sign|sign\s+pdf|pdf\s+editor|acrobat)\b/i, ["pdf", "sign", "esign", "document", "documenso", "stirling-pdf"]],
  [/\b(vpn|wireguard|tailscale|private\s+network|proxy)\b/i, ["vpn", "wireguard", "tailscale", "network", "mesh", "privacy"]],
  [/\b(ad\s*block|ublock|tracker\s+block|privacy\s+extension)\b/i, ["ad", "blocker", "privacy", "extension", "browser"]],
  [/\b(video\s+editor|video\s+editing|premiere|capcut)\b/i, ["video", "editing", "losslesscut", "ffmpeg", "openmontage"]],
  [/\b(local\s+ai|offline\s+ai|run\s+llm|ollama|chatgpt\s+alternative)\b/i, ["ai", "llm", "local", "ollama", "open-webui", "librechat"]],
  [/\b(game\s+launcher|steam\s+alternative|epic\s+launcher|emulat|gta\s*\d*|grand\s+theft\s+auto|ps[2-5]|playstation|xbox|nintendo|switch|wii|gamecube|pc\s+port|porting|recompil|decompil|game\s+engine|godot|bevy|open\s+world|red\s+dead|cyberpunk|elden\s+ring|mod\s+manager|save\s+manager|proton|dxvk|vulkan|retroarch|rpcs3|shadps4|pcsx2|dolphin)\b/i, ["game", "gaming", "launcher", "emulator", "port", "console", "playstation", "pc", "vulkan", "mod", "engine", "hydra", "lutris", "dolphin", "retroarch", "opengame"]],
  [/\b(winrar|winzip|7-?zip|unzip|extract|compress|rar\s+file|zip\s+tool|archive\s+manager)\b/i, ["archive", "zip", "rar", "7z", "extract", "compress", "rustyrar"]],
  [/\b(autocad|solidworks|3d\s+model|cad\s+tool|blender|freecad)\b/i, ["3d", "cad", "modeling", "blender", "freecad", "design"]],
  [/\b(twitch|live\s+stream|streaming\s+software|broadcast)\b/i, ["streaming", "recording", "screen", "video", "obs"]],
  [/\b(torrent|qbittorrent|utorrent|bittorrent|magnet\s+link)\b/i, ["torrent", "bittorrent", "download", "bolttorrent"]],
  [/\b(github|gitlab|git\s+client|git\s+gui|repo\s+search)\b/i, ["git", "github", "gitlab", "repository", "gitilla", "gitea"]],
  [/\b(vercel|netlify|heroku|render|paas|deploy\s+app)\b/i, ["deploy", "hosting", "paas", "coolify", "dokploy", "cloud"]],
  [/\b(datadog|grafana|prometheus|sentry|observability|apm)\b/i, ["monitoring", "observability", "metrics", "logs", "tracing", "signoz"]],
];

function quickEditDist(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let j = 1; j <= b.length; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const tmp = dp[i];
      dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[a.length];
}

function normalizeQueryTyposAndSlang(raw: string): string {
  let out = ` ${raw.toLowerCase()} `;
  // Apply multi-word replacements first
  for (const [wrong, right] of Object.entries(TYPO_AND_SLANG_MAP)) {
    if (wrong.includes(" ")) {
      out = out.replace(new RegExp(`\\b${wrong}\\b`, "gi"), right);
    }
  }
  const words = out.trim().split(/\s+/).filter(Boolean);
  return words
    .map((w) => {
      if (TYPO_AND_SLANG_MAP[w]) return TYPO_AND_SLANG_MAP[w];
      // Catch any unseen typo of "alternative" / "alternate" (e.g. alteneate, altrntve, alternaive)
      if (w.length >= 6 && w.length <= 13 && (w.startsWith("alt") || w.startsWith("alr"))) {
        if (quickEditDist(w, "alternative") <= 3 || quickEditDist(w, "alternate") <= 2) {
          return "alternative";
        }
      }
      return w;
    })
    .join(" ");
}

const QUALIFIER_WORDS = new Set([
  "free", "freemium", "paid", "open-source", "opensource", "open", "source", "oss",
  "self-hosted", "self-hostable", "self", "hosted", "local", "locally", "offline",
  "cloud",
]);

const CATEGORY_HINTS: Array<[RegExp, string]> = [
  [/\b(ai|llm|model|models|diffusion|image generator|inference|agent|mcp)\b/i, "Artificial Intelligence"],
  [/\b(monitor|monitoring|uptime|observability|git|api testing|postman|container|docker)\b/i, "Developer Tools"],
  [/\b(security|cybersecurity|password|scanner|vulnerability|cve)\b/i, "Security"],
  [/\b(database|sql|postgres|postgresql|mysql|sqlite|mongo|mongodb|bi|analytics)\b/i, "Databases"],
  [/\b(notion|notes|wiki|office|document|spreadsheet|knowledge base|crm|sales|pipeline|customer|whatsapp|telegram|signal|messaging|chat|email|zoom|meet|mail)\b/i, "Productivity"],
  [/\b(weather|api|apis|rest|endpoint)\b/i, "APIs"],
  [/\b(design|prototyping|figma|painting|illustration|draw|video|font|emoji|svg|cad)\b/i, "Design"],
  [/\b(kubernetes|k8s|cloud|infrastructure|proxy|reverse proxy|skydrive|onedrive|dropbox|google drive|file storage)\b/i, "Cloud and Infrastructure"],
  [/\b(automation|workflow|smart home|zapier)\b/i, "Automation"],
  [/\b(extension|ad blocker|content blocker)\b/i, "Browser Extensions"],
  [/\b(subdomain|subdomains|sub[- ]domains?|domain|domains|dns|ddns|nameserver)\b/i, "Networking"],
  [/\b(photo|photos|gallery|photo backup|google photos)\b/i, "Mobile Applications"],
  [/\b(game|games|gaming|gta|ps[2-5]|playstation|xbox|nintendo|switch|steam|epic|pc\s+port|porting|recompil|decompil|launcher|emulator|mod\s+manager|save\s+manager|proton|dxvk|vulkan|shader|godot|bevy|open\s+world|red\s+dead|cyberpunk|elden\s+ring|retroarch|rpcs3|shadps4|pcsx2|dolphin)\b/i, "Gaming"],
];

const ALTERNATIVE_PATTERNS = [
  /alternative(?:s)?\s+(?:to|for|of)\s+([a-z0-9._-]+(?:\s+(?:photos|drive|code|teams|office|studio|mail|chat|cloud|analytics|music|notes))?)/i,
  /something\s+like\s+([a-z0-9._-]+(?:\s+(?:photos|drive|code|teams|office|studio|mail|chat|cloud))?)/i,
  /similar\s+to\s+([a-z0-9._-]+(?:\s+(?:photos|drive|code|teams|office|studio|mail|chat|cloud))?)/i,
  /replace(?:ment)?\s+for\s+([a-z0-9._-]+(?:\s+(?:photos|drive|code|teams|office|studio|mail|chat|cloud))?)/i,
  /\b([a-z0-9._-]+)\s+alternative(?:s)?\b/i,
];

const NON_PRODUCT_ALT_WORDS = new Set([
  "free", "open", "open-source", "oss", "self-hosted", "self-hostable",
  "local", "lightweight", "best", "good", "cloud", "web", "new",
]);

const TECH_ALIASES: Record<string, string> = {
  linux: "Linux",
  docker: "Docker",
  kubernetes: "Kubernetes",
  k8s: "Kubernetes",
  rust: "Rust",
  python: "Python",
  react: "React",
  typescript: "TypeScript",
  go: "Go",
  golang: "Go",
  postgresql: "PostgreSQL",
  postgres: "PostgreSQL",
  mongodb: "MongoDB",
  mongo: "MongoDB",
  graphql: "GraphQL",
};

export function isNaturalLanguageQuery(query: string): boolean {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 4) return true;
  return /\b(alternative|like|free|self-hosted|self-hostable|open-source|for|find|tools for)\b/i.test(query);
}

export function deterministicIntentParse(query: string): ParsedSearchIntent {
  const q = normalizeQueryTyposAndSlang(query.trim());
  const lower = q.toLowerCase();

  let pricing: ParsedSearchIntent["pricing"];
  if (/\bfree\b|\bopen[- ]source\b|\boss\b/i.test(lower)) {
    pricing = "Free";
  }

  let hosting: ParsedSearchIntent["hosting"];
  if (/\bself[- ]host(?:ed|able)?\b/i.test(lower)) {
    hosting = "Self-hosted";
  } else if (/\blocal(?:ly)?\b|\boffline\b/i.test(lower)) {
    hosting = "Local";
  }

  let type: ParsedSearchIntent["type"];
  if (/\bapi(?:s)?\b/i.test(lower) && !/\bapi testing\b/i.test(lower)) {
    type = "API";
  } else if (/\bopen[- ]source\b|\boss\b/i.test(lower)) {
    type = "OSS";
  } else if (/\bai\b|\bllm\b|\bmodel/i.test(lower)) {
    type = "AI";
  }

  let alternativeTo: string | undefined;
  for (const rx of ALTERNATIVE_PATTERNS) {
    const m = q.match(rx);
    if (m?.[1] && !NON_PRODUCT_ALT_WORDS.has(m[1].toLowerCase())) {
      alternativeTo = m[1];
      break;
    }
  }

  let category: string | undefined;
  for (const [rx, cat] of CATEGORY_HINTS) {
    if (rx.test(q)) {
      category = cat;
      break;
    }
  }

  const technologies = new Set<string>();
  const rawTokens = lower.replace(/[^a-z0-9+.#-]+/g, " ").split(/\s+/).filter(Boolean);
  const keywords: string[] = [];

  for (const tok of rawTokens) {
    if (TECH_ALIASES[tok]) {
      technologies.add(TECH_ALIASES[tok]);
    }
    if (!STOPWORDS.has(tok) && !QUALIFIER_WORDS.has(tok) && tok.length >= 2) {
      keywords.push(tok);
    }
  }

  const keywordSet = new Set<string>(keywords);
  for (const [rx, extraKeywords] of INTENT_CONCEPT_EXPANSIONS) {
    if (rx.test(q)) {
      for (const ek of extraKeywords) {
        if (!QUALIFIER_WORDS.has(ek)) {
          keywordSet.add(ek);
        }
      }
    }
  }

  return {
    keywords: [...keywordSet],
    category,
    pricing,
    hosting,
    type,
    alternativeTo,
    technologies: [...technologies],
    usedLlm: false,
  };
}

export async function parseSearchIntent(query: string, config: AppConfig): Promise<ParsedSearchIntent> {
  const base = deterministicIntentParse(query);
  if (!isNaturalLanguageQuery(query) || !config.llmProviderUrl || !config.llmApiKey) {
    return base;
  }

  try {
    const res = await fetch(config.llmProviderUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.llmApiKey}`,
      },
      body: JSON.stringify({
        model: config.llmModel,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Extract software discovery search criteria as JSON with keys: keywords (string[]), category (string|null), pricing ('Free'|'Freemium'|'Paid'|null), hosting ('Cloud'|'Self-hosted'|'Local'|null), type ('OSS'|'AI'|'API'|'Tool'|'Service'|'Extension'|null), alternativeTo (string|null), technologies (string[]).",
          },
          { role: "user", content: query },
        ],
      }),
      signal: AbortSignal.timeout(3500),
    });

    if (!res.ok) return base;
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return base;
    const parsed = JSON.parse(content) as Partial<ParsedSearchIntent>;

    return {
      keywords: Array.isArray(parsed.keywords) && parsed.keywords.length ? parsed.keywords.map(String) : base.keywords,
      category: parsed.category || base.category,
      pricing: parsed.pricing || base.pricing,
      hosting: parsed.hosting || base.hosting,
      type: parsed.type || base.type,
      alternativeTo: parsed.alternativeTo || base.alternativeTo,
      technologies: Array.isArray(parsed.technologies) ? parsed.technologies.map(String) : base.technologies,
      usedLlm: true,
    };
  } catch {
    return base;
  }
}
