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
 * Project Classification Service
 * Combines untrusted-text sanitization, deterministic metadata signal extraction,
 * and our custom-trained Discovery SLM (`orbit-discovery-slm-v1`).
 * Never fabricates unknown licences, websites, or documentation URLs.
 */
export class ProjectClassificationService {
  static classify(input: RawProjectClassificationInput): ProjectClassificationResult {
    const cleanName = sanitizeUntrustedText(input.name, 256).text || "Unnamed Project";
    const descSanitized = sanitizeUntrustedText(input.description, 2000);
    const readmeSanitized = sanitizeUntrustedText(input.readmeExcerpt, 6000);

    const combinedText = [
      cleanName,
      descSanitized.text,
      readmeSanitized.text,
      ...(input.topics || []),
      input.language || "",
    ]
      .filter(Boolean)
      .join(" ");

    const prediction = ModelProviderService.classifyWithNativeModel(combinedText);
    const lower = combinedText.toLowerCase();

    const categories = new Set<string>();
    // Domain-specific high-confidence rules override generic language priors (e.g. C/Rust/JS)
    if (/\b(subdomain|subdomains|dns|ddns|nameserver|anycast|tunnel|vpn|proxy|packet)\b/i.test(lower)) {
      if (/\b(reconnaissance|port scan|pentest|vulnerability|exploit|scanner)\b/i.test(lower)) {
        categories.add("Security");
      }
      categories.add("Networking");
    }
    if (prediction.categories[0]) {
      categories.add(prediction.categories[0].name);
    } else if (input.fallbackCategory) {
      categories.add(input.fallbackCategory);
    }
    if (prediction.categories[1] && prediction.categories[1].confidence >= 0.22) {
      categories.add(prediction.categories[1].name);
    }
    if (/\b(self-hosted|selfhosted|docker-compose|homelab)\b/i.test(lower)) {
      categories.add("Self-hosted Software");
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
      confidence: prediction.categories[0]?.confidence ?? 0.5,
      promptInjectionSanitized: descSanitized.strippedInjectionCount > 0 || readmeSanitized.strippedInjectionCount > 0,
    };
  }
}
