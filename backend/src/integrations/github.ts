import { safeFetchWithRedirectCheck } from "../utils/ssrf.js";

export interface DiscoveredRepoRecord {
  externalId: string;
  provider: "github" | "gitlab";
  name: string;
  fullName: string;
  description: string;
  repositoryUrl: string;
  websiteUrl?: string;
  licence?: string;
  stars: number;
  forks: number;
  topics: string[];
  language?: string;
  lastPushedAt?: string;
  archived: boolean;
  rawSummary: Record<string, unknown>;
}

interface GitHubRepoItem {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  topics?: string[];
  language: string | null;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  pushed_at?: string;
  archived?: boolean;
}

function buildGitHubHeaders(token?: string, clientId?: string, clientSecret?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Orbit-Discovery-Indexer/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (clientId && clientSecret) {
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
  }
  return headers;
}

export async function searchGitHubRepositories(
  query: string,
  token?: string,
  perPage = 10,
  clientId?: string,
  clientSecret?: string
): Promise<DiscoveredRepoRecord[]> {
  const url = new URL("https://api.github.com/search/repositories");
  url.searchParams.set("q", query);
  url.searchParams.set("sort", "stars");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", String(Math.min(25, Math.max(1, perPage))));

  const headers = buildGitHubHeaders(token, clientId, clientSecret);

  const res = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(10000),
  });

  if (res.status === 403 || res.status === 429) {
    throw new Error(`GitHub API rate limit encountered (${res.status}).`);
  }
  if (!res.ok) {
    throw new Error(`GitHub API returned status ${res.status}.`);
  }

  const data = (await res.json()) as { items?: GitHubRepoItem[] };
  return (data.items || []).map((item) => ({
    externalId: String(item.id),
    provider: "github",
    name: item.name,
    fullName: item.full_name,
    description: (item.description || "").trim().slice(0, 400),
    repositoryUrl: item.html_url,
    websiteUrl: item.homepage && item.homepage.startsWith("http") ? item.homepage.trim() : undefined,
    licence: item.license?.spdx_id && item.license.spdx_id !== "NOASSERTION"
      ? item.license.spdx_id
      : item.license?.name || undefined,
    stars: item.stargazers_count || 0,
    forks: item.forks_count || 0,
    topics: Array.isArray(item.topics) ? item.topics.slice(0, 12) : [],
    language: item.language || undefined,
    lastPushedAt: item.pushed_at,
    archived: Boolean(item.archived),
    rawSummary: {
      full_name: item.full_name,
      stars: item.stargazers_count,
      forks: item.forks_count,
      pushed_at: item.pushed_at,
    },
  }));
}

export async function fetchGitHubRepoMetadata(
  owner: string,
  repo: string,
  token?: string,
  clientId?: string,
  clientSecret?: string
): Promise<DiscoveredRepoRecord | null> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const headers = buildGitHubHeaders(token, clientId, clientSecret);

  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub repo fetch failed (${res.status})`);
  const item = (await res.json()) as GitHubRepoItem;
  return {
    externalId: String(item.id),
    provider: "github",
    name: item.name,
    fullName: item.full_name,
    description: (item.description || "").trim().slice(0, 400),
    repositoryUrl: item.html_url,
    websiteUrl: item.homepage && item.homepage.startsWith("http") ? item.homepage.trim() : undefined,
    licence: item.license?.spdx_id && item.license.spdx_id !== "NOASSERTION"
      ? item.license.spdx_id
      : item.license?.name || undefined,
    stars: item.stargazers_count || 0,
    forks: item.forks_count || 0,
    topics: Array.isArray(item.topics) ? item.topics.slice(0, 12) : [],
    language: item.language || undefined,
    lastPushedAt: item.pushed_at,
    archived: Boolean(item.archived),
    rawSummary: {
      full_name: item.full_name,
      stars: item.stargazers_count,
      forks: item.forks_count,
      pushed_at: item.pushed_at,
    },
  };
}

export interface GitHubTrendingSlug {
  owner: string;
  repo: string;
  fullName: string;
  starsToday?: number;
}

const RESERVED_OWNER_SEGMENTS = new Set([
  "about",
  "apps",
  "collections",
  "contact",
  "enterprise",
  "explore",
  "features",
  "login",
  "marketplace",
  "notifications",
  "organizations",
  "pricing",
  "search",
  "settings",
  "signup",
  "site",
  "sponsors",
  "topics",
  "trending",
]);

export function parseGitHubTrendingHtml(html: string, limit = 25): GitHubTrendingSlug[] {
  const results: GitHubTrendingSlug[] = [];
  const seen = new Set<string>();
  const articleRegex = /<article[^>]*class="[^"]*\bBox-row\b[^"]*"[^>]*>([\s\S]*?)<\/article>/gi;
  let match: RegExpExecArray | null;

  while ((match = articleRegex.exec(html)) !== null && results.length < limit) {
    const block = match[1];
    const h2Match = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(block);
    if (!h2Match) continue;
    const hrefMatch = /href="\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)"/i.exec(h2Match[1]);
    if (!hrefMatch) continue;

    const owner = hrefMatch[1].trim();
    const repo = hrefMatch[2].trim();
    if (!owner || !repo || RESERVED_OWNER_SEGMENTS.has(owner.toLowerCase())) continue;

    const fullName = `${owner}/${repo}`;
    const key = fullName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const starsTodayMatch = /([\d,]+)\s+stars?\s+(?:today|this\s+week|this\s+month)/i.exec(block);
    const starsToday = starsTodayMatch
      ? Number(starsTodayMatch[1].replace(/,/g, ""))
      : undefined;

    results.push({ owner, repo, fullName, starsToday: Number.isFinite(starsToday) ? starsToday : undefined });
  }

  return results;
}

export async function fetchGitHubTrendingRepos(options: {
  since?: "daily" | "weekly" | "monthly";
  language?: string;
  limit?: number;
  token?: string;
  clientId?: string;
  clientSecret?: string;
} = {}): Promise<{ repos: DiscoveredRepoRecord[]; slugsFound: number; failedEnrichments: number }> {
  const since = options.since ?? "daily";
  const limit = Math.min(25, Math.max(1, options.limit ?? 15));
  const langSegment = options.language ? `/${encodeURIComponent(options.language.toLowerCase())}` : "";
  const trendingUrl = `https://github.com/trending${langSegment}?since=${encodeURIComponent(since)}`;

  const res = await safeFetchWithRedirectCheck(trendingUrl, {
    method: "GET",
    headers: {
      "User-Agent": "Orbit-Discovery-Indexer/1.0",
      Accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`GitHub Trending page returned status ${res.status}.`);
  }

  const html = (await res.text()).slice(0, 2_000_000);
  const slugs = parseGitHubTrendingHtml(html, limit);

  const repos: DiscoveredRepoRecord[] = [];
  let failedEnrichments = 0;

  for (let i = 0; i < slugs.length; i++) {
    const entry = slugs[i];
    try {
      const enriched = await fetchGitHubRepoMetadata(
        entry.owner,
        entry.repo,
        options.token,
        options.clientId,
        options.clientSecret
      );
      if (!enriched) continue;
      enriched.rawSummary = {
        ...enriched.rawSummary,
        trendingRank: i + 1,
        trendingSince: since,
        ...(entry.starsToday !== undefined ? { starsToday: entry.starsToday } : {}),
      };
      repos.push(enriched);
    } catch {
      failedEnrichments += 1;
    }
  }

  return { repos, slugsFound: slugs.length, failedEnrichments };
}
