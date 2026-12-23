import type { AppConfig } from "../config/env.js";
import { ProjectClassificationService } from "../intelligence/classification/project-classification.service.js";
import { sanitizeUntrustedText } from "../intelligence/core/security-guard.js";
import { normalizeUrlKey } from "../utils/slug.js";
import { searchGitHubRepositories } from "./github.js";

export interface ExternalSearchResult {
  title: string;
  url: string;
  snippet: string;
  source: "external" | "github";
  verified: false;
  category?: string;
  licence?: string;
  stars?: number;
  language?: string;
  type?: string;
}

export async function queryExternalSearchFallback(
  query: string,
  config: AppConfig,
  keywords: string[] = [],
  existingRepoKeys: Set<string> = new Set()
): Promise<ExternalSearchResult[]> {
  const results: ExternalSearchResult[] = [];

  // 1. Live AI-classified GitHub Discovery Search (when outside unit-test offline runs)
  if (config.nodeEnv !== "test") {
    try {
      const searchTerms = (keywords.length > 0 ? keywords : query.trim().split(/\s+/))
        .slice(0, 4)
        .join(" ");
      if (searchTerms.trim()) {
        const repos = await searchGitHubRepositories(
          searchTerms,
          config.githubToken || undefined,
          6,
          config.githubClientId || undefined,
          config.githubClientSecret || undefined
        );
        for (const repo of repos) {
          if (repo.archived) continue;
          const normKey = normalizeUrlKey(repo.repositoryUrl);
          if (normKey && existingRepoKeys.has(normKey)) continue;

          const classified = ProjectClassificationService.classify({
            name: repo.name,
            description: repo.description,
            topics: repo.topics,
            language: repo.language,
            licence: repo.licence,
            websiteUrl: repo.websiteUrl,
            repositoryUrl: repo.repositoryUrl,
          });

          results.push({
            title: repo.fullName || classified.name,
            url: repo.repositoryUrl,
            snippet: sanitizeUntrustedText(classified.shortDescription, 280).text,
            source: "github",
            verified: false,
            category: classified.categories[0],
            licence: classified.licence,
            stars: repo.stars,
            language: repo.language,
            type: classified.type,
          });
          if (results.length >= 6) break;
        }
      }
    } catch {
      // Non-fatal: external search provider or internal results continue cleanly
    }
  }

  // 2. Optional external Web Search fallback provider
  if (config.externalSearchUrl && config.externalSearchApiKey && results.length < 6) {
    try {
      const res = await fetch(config.externalSearchUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": config.externalSearchApiKey,
          Authorization: `Bearer ${config.externalSearchApiKey}`,
        },
        body: JSON.stringify({ q: query, num: 5 }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        if (Array.isArray(data.organic)) {
          for (const item of data.organic.slice(0, 5)) {
            const url = String(item.link || "");
            if (url.startsWith("http")) {
              results.push({
                title: sanitizeUntrustedText(String(item.title || "External Result"), 120).text,
                url,
                snippet: sanitizeUntrustedText(String(item.snippet || ""), 260).text,
                source: "external",
                verified: false,
              });
            }
          }
        } else if (Array.isArray(data.results)) {
          for (const item of data.results.slice(0, 5)) {
            const url = String(item.url || "");
            if (url.startsWith("http")) {
              results.push({
                title: sanitizeUntrustedText(String(item.title || "External Result"), 120).text,
                url,
                snippet: sanitizeUntrustedText(String(item.content || ""), 260).text,
                source: "external",
                verified: false,
              });
            }
          }
        }
      }
    } catch {
      // Non-fatal
    }
  }

  return results.slice(0, 6);
}
