import type { HostingModel, PricingModel, ProjectType } from "../../database/schemas.js";
import { sanitizeUntrustedText } from "../core/security-guard.js";
import { ModelProviderService } from "../providers/model-provider.service.js";

export interface RawProjectClassificationInput {
  name: string;
  description?: string | null;
  readmeExcerpt?: string | null;
  topics?: string[];
  language?: string | null;
  licence?: string | null;
  websiteUrl?: string | null;
  repositoryUrl?: string | null;
  documentationUrl?: string | null;
  fallbackCategory?: string;
}

export interface ProjectClassificationResult {
  name: string;
  shortDescription: string;
  categories: string[];
  subcategories: string[];
  languages: string[];
  technologies: string[];
  tags: string[];
  type: ProjectType;
  licence: string;
  pricing: PricingModel | "Unknown";
  hosting: HostingModel[];
  platforms: string[];
  confidence: number;
  promptInjectionSanitized: boolean;
}

const KNOWN_TECHNOLOGIES = [
  "Docker", "Kubernetes", "PostgreSQL", "SQLite", "MongoDB", "Redis", "GraphQL",
  "REST API", "TypeScript", "React", "Next.js", "Fastify", "Node.js", "Rust",
  "Go", "Python", "Tauri", "Electron", "WebRTC", "DNS", "OIDC", "SAML",
  "Prometheus", "OpenTelemetry", "Llama.cpp", "CUDA", "PyTorch",
];

/**
 * Weighted domain classification rules.
 * Keeps high-confidence semantic intent (e.g. UI/UX -> Design, Prompts -> AI,
 * reverse-API -> APIs/Developer Tools) from being misclassified as Gaming or Mobile
 * by small statistical priors.
 */
const DOMAIN_CATEGORY_RULES: Array<{ category: string; strong: RegExp[]; medium: RegExp[] }> = [
  {
    category: "Artificial Intelligence",
    strong: [
      /\b(llm|llms|ai[- ]agents?|agentic|mcp[- ]server|model context protocol|prompts?[- ]?(chat|library|engineering)?|rag|vector embeddings?|local ai|ollama|stable diffusion|fine[- ]tun(?:e|ing)|chatbot|transformer|neural network|machine learning|langchain|llama\.?cpp|openai|anthropic|claude[- ]code|gemini|chatgpt|agent[- ]skills?|coding agent|ai coding)\b/i,
    ],
    medium: [
      /\b(ai|inference|gpu|cuda|pytorch|weights|models?|skills?|copilot|cursor|vllm|whisper)\b/i,
    ],
  },
  {
    category: "Design",
    strong: [
      /\b(ui\/ux|ui[- ]ux|ux[- ]design|ui[- ]design|design[- ]system|figma|vector graphics|svg editor|image editor|photo editor|3d model(?:ing)?|blender|freecad|animation|typography|color palette|wireframe|prototyping|screen record(?:er|ing)?|video edit(?:or|ing))\b/i,
    ],
    medium: [
      /\b(design|ui|ux|icons?|fonts?|canvas|css|tailwind|shaders?|graphics|themes?)\b/i,
    ],
  },
  {
    category: "APIs",
    strong: [
      /\b(reverse[- ]api|api[- ]client|api[- ]testing|api[- ]gateway|openapi|swagger|graphql|rest[- ]api|grpc|postman|public[- ]apis?|http[- ]client)\b/i,
    ],
    medium: [
      /\b(api|apis|endpoints?|webhooks?|rest|json|sdk)\b/i,
    ],
  },
  {
    category: "Security",
    strong: [
      /\b(cybersecurity|pentest|penetration testing|vulnerability|cve|reconnaissance|port[- ]scan|exploit|malware|forensics|firewall|siem|osint|password manager|encryption|oidc|saml|oauth2?|zero[- ]trust|secret[- ]scan(?:ning)?|reverse[- ]engineer(?:ing)?)\b/i,
    ],
    medium: [
      /\b(security|auth|authentication|privacy|audit|scanner|sandbox|tls|ssl)\b/i,
    ],
  },
  {
    category: "Networking",
    strong: [
      /\b(sub[- ]?domains?|dns|ddns|nameserver|anycast|wireguard|vpn|reverse[- ]proxy|bittorrent|torrent|load balancer|mesh network|packet capture)\b/i,
    ],
    medium: [
      /\b(network|networking|proxy|tunnel|http|tcp|udp|routing|websocket)\b/i,
    ],
  },
  {
    category: "Databases",
    strong: [
      /\b(database|rdbms|nosql|postgresql|postgres|mysql|sqlite|mongodb|redis|clickhouse|duckdb|time[- ]series db|vector database|spreadsheet|airtable)\b/i,
    ],
    medium: [
      /\b(sql|db|orm|schema|migrations?|query engine|storage engine)\b/i,
    ],
  },
  {
    category: "Gaming",
    strong: [
      /\b(game[- ]engine|game[- ]launcher|game[- ]server|game[- ]development|emulator|emulation|mod[- ]manager|modding|playstation|ps[2-5]|xbox|nintendo|steam|retroarch|rpcs3|pcsx2|shadps4|dolphin[- ]emu|godot|unreal engine|bevy|video[- ]game|multiplayer game|open[- ]source game|roguelike|rpg|minecraft|gta\s*\d*|grand theft auto|pc[- ]port|recompilation|decompilation)\b/i,
    ],
    medium: [
      /\b(gaming|games?|gamer|dxvk|proton|vulkan|shader|rom|save[- ]game)\b/i,
    ],
  },
  {
    category: "Automation",
    strong: [
      /\b(workflow automation|n8n|zapier|rpa|task scheduler|browser automation|web scraper|web crawler|ci\/cd)\b/i,
    ],
    medium: [
      /\b(automation|automate|workflow|workflows|scraper|crawler|cron|bot|pipeline|orchestrat(?:e|ion))\b/i,
    ],
  },
  {
    category: "Developer Tools",
    strong: [
      /\b(cli[- ]tool|command[- ]line|terminal emulator|code[- ]editor|ide|compiler|linter|formatter|debugger|git[- ]client|observability|telemetry|open[- ]telemetry|package manager|build tool|testing framework|unit test|devtools|developer tools)\b/i,
    ],
    medium: [
      /\b(cli|terminal|shell|git|github|gitlab|sdk|framework|library|debug|benchmark|monitoring|logs?|tracing)\b/i,
    ],
  },
  {
    category: "Productivity",
    strong: [
      /\b(note[- ]taking|knowledge base|markdown notes|wiki|kanban|project management|task manager|todo list|calendar|crm|email client|meeting notes|archive manager|winrar|7-?zip|file manager)\b/i,
    ],
    medium: [
      /\b(notes?|docs?|documentation|workspace|productivity|team chat|messaging|tasks?|issues?|extract|compress|zip|rar)\b/i,
    ],
  },
  {
    category: "Cloud and Infrastructure",
    strong: [
      /\b(kubernetes|k8s|docker[- ]compose|terraform|ansible|virtualization|hypervisor|paas|cloud native|infrastructure as code|homelab|self[- ]hosted platform)\b/i,
    ],
    medium: [
      /\b(docker|container|containers|cloud|deploy|deployment|hosting|server|backup|cluster)\b/i,
    ],
  },
  {
    category: "Data and Analytics",
    strong: [
      /\b(data pipeline|etl|business intelligence|data visualization|web analytics|time[- ]series analytics|dataframe)\b/i,
    ],
    medium: [
      /\b(analytics|dashboard|metrics|charts?|visualization|csv|parquet|pandas|spark|bi)\b/i,
    ],
  },
  {
    category: "Mobile Applications",
    strong: [
      /\b(android[- ]app|ios[- ]app|flutter[- ]app|react[- ]native|kotlin multiplatform|swiftui|mobile[- ]app)\b/i,
    ],
    medium: [
      /\b(android|ios|iphone|ipad|flutter|apk)\b/i,
    ],
  },
  {
    category: "Browser Extensions",
    strong: [
      /\b(chrome extension|firefox extension|browser extension|webextension|userscript|ad[- ]blocker|ublock)\b/i,
    ],
    medium: [
      /\b(extension|addon|add-on|tampermonkey)\b/i,
    ],
  },
  {
    category: "Operating Systems",
    strong: [
      /\b(linux distro|linux distribution|window manager|desktop environment|operating system|bootloader|nixos|arch linux|kernel)\b/i,
    ],
    medium: [
      /\b(wayland|x11|systemd|distro|os)\b/i,
    ],
  },
  {
    category: "Self-hosted Software",
    strong: [
      /\b(self[- ]hosted|selfhosted|homelab|docker[- ]compose)\b/i,
    ],
    medium: [
      /\b(on[- ]prem|on[- ]premise|private cloud)\b/i,
    ],
  },
];

const GAMING_SANITY_RX =
  /\b(game|games|gaming|gamer|emulator|emulation|playstation|ps[2-5]|xbox|nintendo|steam|godot|unreal|bevy|minecraft|gta|modding|rom|dxvk|proton|vulkan|recomp|decomp|roguelike|rpg|multiplayer|arcade)\b/i;

function scoreDomainCategories(primaryText: string, secondaryText: string): Array<{ category: string; score: number }> {
  const scored: Array<{ category: string; score: number }> = [];
  for (const rule of DOMAIN_CATEGORY_RULES) {
    let score = 0;
    for (const rx of rule.strong) {
      const pHits = (primaryText.match(new RegExp(rx.source, "gi")) || []).length;
      const sHits = (secondaryText.match(new RegExp(rx.source, "gi")) || []).length;
      score += Math.min(pHits, 3) * 5 + Math.min(sHits, 2) * 1.5;
    }
    for (const rx of rule.medium) {
      const pHits = (primaryText.match(new RegExp(rx.source, "gi")) || []).length;
      const sHits = (secondaryText.match(new RegExp(rx.source, "gi")) || []).length;
      score += Math.min(pHits, 3) * 2 + Math.min(sHits, 2) * 0.5;
    }
    if (score > 0) {
      scored.push({ category: rule.category, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

/**
 * Project Classification Service
 * Combines untrusted-text sanitization, weighted domain-specific rules,
 * and our custom-trained Discovery SLM (`orbit-discovery-slm-v1`).
 * Never fabricates unknown licences, websites, or documentation URLs.
 */
export class ProjectClassificationService {
  static classify(input: RawProjectClassificationInput): ProjectClassificationResult {
    const cleanName = sanitizeUntrustedText(input.name, 256).text || "Unnamed Project";
    const descSanitized = sanitizeUntrustedText(input.description, 2000);
    const readmeSanitized = sanitizeUntrustedText(input.readmeExcerpt, 6000);
    const topicsText = (input.topics || []).join(" ");

    // Primary signal carries name, description, and topics (high signal-to-noise).
    const primaryText = [cleanName, descSanitized.text, topicsText].filter(Boolean).join(" ");
    const secondaryText = readmeSanitized.text || "";
    const combinedText = [primaryText, secondaryText, input.language || ""].filter(Boolean).join(" ");

    const prediction = ModelProviderService.classifyWithNativeModel(combinedText);
    const lower = combinedText.toLowerCase();
    const ruleScores = scoreDomainCategories(primaryText, secondaryText);

    const categories = new Set<string>();

    // 1. High-confidence weighted domain rules win over generic statistical priors.
    if (ruleScores.length > 0 && ruleScores[0].score >= 3) {
      categories.add(ruleScores[0].category);
      if (ruleScores.length > 1 && ruleScores[1].score >= Math.max(4, ruleScores[0].score * 0.6)) {
        categories.add(ruleScores[1].category);
      }
    }

    // 2. Consult native SLM model — guard against false "Gaming" classifications
    //    when no real gaming keyword exists in the project's name/description/topics.
    const slmTop = prediction.categories[0];
    if (slmTop && categories.size < 2) {
      const isFalseGaming = slmTop.name === "Gaming" && !GAMING_SANITY_RX.test(primaryText);
      if (!isFalseGaming && (categories.size === 0 || slmTop.confidence >= 0.3)) {
        categories.add(slmTop.name);
      }
    }
    const slmSecond = prediction.categories[1];
    if (slmSecond && categories.size < 2 && slmSecond.confidence >= 0.25) {
      const isFalseGaming = slmSecond.name === "Gaming" && !GAMING_SANITY_RX.test(primaryText);
      if (!isFalseGaming) {
        categories.add(slmSecond.name);
      }
    }

    // 3. Always preserve explicit Networking/Self-hosted signals when strongly present.
    if (/\b(subdomain|subdomains|dns|ddns|nameserver|anycast|tunnel|vpn|wireguard|reverse[- ]proxy)\b/i.test(primaryText)) {
      if (/\b(reconnaissance|port[- ]scan|pentest|vulnerability|exploit|scanner)\b/i.test(primaryText)) {
        categories.add("Security");
      }
      categories.add("Networking");
    }
    if (/\b(self-hosted|selfhosted|docker-compose|homelab)\b/i.test(primaryText)) {
      categories.add("Self-hosted Software");
    }

    if (categories.size === 0) {
      if (ruleScores[0]) {
        categories.add(ruleScores[0].category);
      } else if (input.fallbackCategory && (input.fallbackCategory !== "Gaming" || GAMING_SANITY_RX.test(primaryText))) {
        categories.add(input.fallbackCategory);
      } else {
        categories.add("Developer Tools");
      }
    }

    const languages = input.language ? [input.language] : [];
    const techSet = new Set<string>();
    for (const tech of KNOWN_TECHNOLOGIES) {
      const rx = new RegExp(`\\b${tech.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (rx.test(combinedText)) techSet.add(tech);
    }
    for (const topic of input.topics || []) {
      const cleaned = sanitizeUntrustedText(topic, 64).text;
      if (cleaned && techSet.size < 6) techSet.add(cleaned);
    }

    const hosting = new Set<HostingModel>();
    if (/\b(self-hosted|selfhosted|docker|compose|server)\b/i.test(lower)) hosting.add("Self-hosted");
    if (/\b(cli|desktop|macos|windows|linux|local|offline)\b/i.test(lower)) hosting.add("Local");
    if (/\b(cloud|hosted|saas|web app|api)\b/i.test(lower)) hosting.add("Cloud");
    if (hosting.size === 0) hosting.add("Self-hosted");

    const platforms = new Set<string>();
    for (const [rx, label] of [
      [/\blinux\b/i, "Linux"],
      [/\bmacos\b|\bdarwin\b/i, "macOS"],
      [/\bwindows\b/i, "Windows"],
      [/\bdocker\b|\bcontainer\b/i, "Docker"],
      [/\bandroid\b/i, "Android"],
      [/\bios\b/i, "iOS"],
      [/\bweb\b|\bbrowser\b/i, "Web"],
    ] as const) {
      if (rx.test(lower)) platforms.add(label);
    }
    if (platforms.size === 0 && input.websiteUrl) platforms.add("Web");

    let pricing: PricingModel | "Unknown" = "Unknown";
    if (/\b(mit|apache|gpl|agpl|mpl|bsd|isc|eupl|open[- ]source)\b/i.test(`${input.licence || ""} ${lower}`)) {
      pricing = /\b(enterprise|pro tier|freemium|paid plan)\b/i.test(lower) ? "Freemium" : "Free";
    } else if (/\bfree\b/i.test(lower)) {
      pricing = "Free";
    }

    const shortDesc = descSanitized.text
      ? descSanitized.text.slice(0, 220)
      : `${cleanName} — metadata summary unavailable; review source repository.`;

    const confidence =
      ruleScores.length > 0 && ruleScores[0].score >= 5
        ? Math.min(0.95, 0.72 + ruleScores[0].score * 0.02)
        : (prediction.categories[0]?.confidence ?? 0.5);

    return {
      name: cleanName,
      shortDescription: shortDesc,
      categories: [...categories],
      subcategories: (input.topics || []).slice(0, 4),
      languages,
      technologies: [...techSet].slice(0, 6),
      tags: (input.topics?.length ? input.topics : [...techSet]).slice(0, 4),
      type: prediction.predictedType,
      licence: input.licence?.trim() || "Unknown",
      pricing,
      hosting: [...hosting],
      platforms: [...platforms],
      confidence,
      promptInjectionSanitized: descSanitized.strippedInjectionCount > 0 || readmeSanitized.strippedInjectionCount > 0,
    };
  }
}
