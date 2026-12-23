import { searchGitHubRepositories, type DiscoveredRepoRecord } from "../../integrations/github.js";
import { searchGitLabProjects } from "../../integrations/gitlab.js";
import { queryExternalSearchFallback } from "../../integrations/external-search.js";
import { sanitizeUntrustedText } from "../core/security-guard.js";
import { assertSafeOutboundUrl, safeFetchWithRedirectCheck } from "../../utils/ssrf.js";
import { parseAwesomeMarkdownEntries, retryWithBackoff } from "./awesome-parser.js";
import {
  BoundedTokenBucket,
  type ConnectorCollectContext,
  type ConnectorProvider,
  type NormalizedDiscoveryRecord,
  type SourceConnector,
  type SourceMetadata,
} from "./source-connector.js";

function standardErrorReport(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  const retryable = /429|timeout|ECONNRESET|503|rate/i.test(msg);
  return {
    code: retryable ? "CONNECTOR_RATE_OR_TRANSIENT" : "CONNECTOR_ERROR",
    message: msg.slice(0, 260),
    retryable,
  };
}

class GitHubConnector implements SourceConnector<DiscoveredRepoRecord> {
  private readonly limiter = new BoundedTokenBucket(30);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "github",
      displayName: "GitHub Official REST API",
      reliabilityTier: "primary",
      requiresCredentials: false,
      credentialEnvVars: ["GITHUB_TOKEN"],
      rateLimitPerMinute: 30,
      notes: "Official api.github.com repository search (higher quota with GITHUB_TOKEN or OAuth client credentials).",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext) {
    return searchGitHubRepositories(
      ctx.queryOrUrl,
      ctx.githubToken,
      ctx.limit,
      ctx.githubClientId,
      ctx.githubClientSecret
    );
  }
  normalize(raw: DiscoveredRepoRecord): NormalizedDiscoveryRecord {
    return {
      provider: "github",
      externalId: raw.externalId,
      name: sanitizeUntrustedText(raw.name, 140).text,
      description: sanitizeUntrustedText(raw.description, 1000).text,
      repositoryUrl: raw.repositoryUrl,
      websiteUrl: raw.websiteUrl,
      licence: raw.licence,
      stars: raw.stars,
      topics: raw.topics.slice(0, 8),
      language: raw.language,
      lastPushedAt: raw.lastPushedAt,
      archived: raw.archived,
      sourceUrl: raw.repositoryUrl,
      retrievedAt: new Date().toISOString(),
      rawSummary: raw.rawSummary,
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    if (rec.archived) return { valid: false, reason: "Archived upstream" };
    if (!rec.repositoryUrl) return { valid: false, reason: "Missing repository URL" };
    if (rec.websiteUrl) {
      try { await assertSafeOutboundUrl(rec.websiteUrl); } catch { rec.websiteUrl = undefined; }
    }
    return { valid: true };
  }
}

class GitLabConnector implements SourceConnector<DiscoveredRepoRecord> {
  private readonly limiter = new BoundedTokenBucket(30);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "gitlab",
      displayName: "GitLab Public API",
      reliabilityTier: "primary",
      requiresCredentials: false,
      credentialEnvVars: ["GITLAB_TOKEN"],
      rateLimitPerMinute: 30,
      notes: "Official gitlab.com/api/v4/projects public search.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext) {
    return searchGitLabProjects(ctx.queryOrUrl, ctx.gitlabToken, ctx.limit);
  }
  normalize(raw: DiscoveredRepoRecord): NormalizedDiscoveryRecord {
    return {
      provider: "gitlab",
      externalId: raw.externalId,
      name: sanitizeUntrustedText(raw.name, 140).text,
      description: sanitizeUntrustedText(raw.description, 1000).text,
      repositoryUrl: raw.repositoryUrl,
      websiteUrl: raw.websiteUrl,
      licence: raw.licence,
      stars: raw.stars,
      topics: raw.topics.slice(0, 8),
      language: raw.language,
      lastPushedAt: raw.lastPushedAt,
      archived: raw.archived,
      sourceUrl: raw.repositoryUrl,
      retrievedAt: new Date().toISOString(),
      rawSummary: raw.rawSummary,
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    if (rec.archived) return { valid: false, reason: "Archived upstream" };
    return { valid: Boolean(rec.repositoryUrl) };
  }
}

interface CodebergRepo {
  id: number;
  name: string;
  full_name: string;
  description?: string;
  html_url: string;
  website?: string;
  stars_count?: number;
  language?: string;
  archived?: boolean;
  updated_at?: string;
}

class CodebergConnector implements SourceConnector<CodebergRepo> {
  private readonly limiter = new BoundedTokenBucket(20);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "codeberg",
      displayName: "Codeberg / Forgejo API v1",
      reliabilityTier: "primary",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 20,
      notes: "Public Codeberg repository search without authentication.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext): Promise<CodebergRepo[]> {
    const res = await fetch(
      `https://codeberg.org/api/v1/repos/search?q=${encodeURIComponent(ctx.queryOrUrl)}&limit=${Math.min(20, ctx.limit)}`,
      { headers: { "User-Agent": "OrbitDiscovery/1.0" }, signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) throw new Error(`Codeberg API returned ${res.status}`);
    const data = (await res.json()) as { data?: CodebergRepo[] };
    return data.data || [];
  }
  normalize(raw: CodebergRepo): NormalizedDiscoveryRecord {
    return {
      provider: "codeberg",
      externalId: String(raw.id),
      name: sanitizeUntrustedText(raw.name, 140).text,
      description: sanitizeUntrustedText(raw.description || `${raw.full_name} on Codeberg`, 800).text,
      repositoryUrl: raw.html_url,
      websiteUrl: raw.website || undefined,
      stars: raw.stars_count || 0,
      topics: [],
      language: raw.language || undefined,
      lastPushedAt: raw.updated_at,
      archived: Boolean(raw.archived),
      sourceUrl: raw.html_url,
      retrievedAt: new Date().toISOString(),
      rawSummary: { fullName: raw.full_name },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    if (rec.archived) return { valid: false, reason: "Archived upstream" };
    if (rec.websiteUrl) {
      try { await assertSafeOutboundUrl(rec.websiteUrl); } catch { rec.websiteUrl = undefined; }
    }
    return { valid: Boolean(rec.repositoryUrl) };
  }
}

interface HnHit {
  objectID: string;
  title?: string;
  url?: string;
  story_text?: string;
  points?: number;
  created_at?: string;
}

class HackerNewsConnector implements SourceConnector<HnHit> {
  private readonly limiter = new BoundedTokenBucket(30);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "hackernews",
      displayName: "Hacker News Algolia Search API",
      reliabilityTier: "discovery_only",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 30,
      notes: "Official hn.algolia.com Show HN & project release feed.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext): Promise<HnHit[]> {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(ctx.queryOrUrl)}&tags=show_hn&hitsPerPage=${Math.min(20, ctx.limit)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) throw new Error(`HN Algolia API returned ${res.status}`);
    const data = (await res.json()) as { hits?: HnHit[] };
    return data.hits || [];
  }
  normalize(raw: HnHit): NormalizedDiscoveryRecord | null {
    if (!raw.title || !raw.url) return null;
    const cleanTitle = sanitizeUntrustedText(raw.title.replace(/^Show HN:\s*/i, ""), 120).text;
    const isGit = /github\.com|gitlab\.com|codeberg\.org/i.test(raw.url);
    return {
      provider: "hackernews",
      externalId: raw.objectID,
      name: cleanTitle,
      description: sanitizeUntrustedText(raw.story_text || raw.title, 800).text,
      repositoryUrl: isGit ? raw.url : undefined,
      websiteUrl: isGit ? undefined : raw.url,
      stars: raw.points || 0,
      topics: ["show-hn"],
      lastPushedAt: raw.created_at,
      archived: false,
      sourceUrl: `https://news.ycombinator.com/item?id=${raw.objectID}`,
      retrievedAt: new Date().toISOString(),
      rawSummary: { points: raw.points, hnUrl: `https://news.ycombinator.com/item?id=${raw.objectID}` },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    const candidateUrl = rec.repositoryUrl || rec.websiteUrl;
    if (!candidateUrl) return { valid: false, reason: "Missing target URL" };
    try {
      await assertSafeOutboundUrl(candidateUrl);
      return { valid: true };
    } catch {
      return { valid: false, reason: "Failed SSRF URL safety check" };
    }
  }
}

interface RssEntry {
  id: string;
  title: string;
  link: string;
  summary: string;
  published?: string;
}

class RssConnector implements SourceConnector<RssEntry> {
  private readonly limiter = new BoundedTokenBucket(15);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "rss",
      displayName: "Permitted RSS / Release Feeds",
      reliabilityTier: "primary",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 15,
      notes: "SSRF-safe XML feed parser with untrusted HTML stripping.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext): Promise<RssEntry[]> {
    const res = await safeFetchWithRedirectCheck(ctx.queryOrUrl, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "OrbitDiscovery-RSS/1.0" },
    });
    if (!res.ok) throw new Error(`RSS feed returned ${res.status}`);
    const xml = (await res.text()).slice(0, 500_000);
    const items: RssEntry[] = [];
    const entryMatches = xml.matchAll(/<(?:item|entry)>([\s\S]*?)<\/(?:item|entry)>/gi);
    for (const m of entryMatches) {
      const block = m[1];
      const title = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "").trim();
      const link = (
        block.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] ||
        block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] ||
        ""
      ).trim();
      const summary = (block.match(/<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)>/i)?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "").trim();
      if (title && link) {
        items.push({ id: link, title, link, summary });
      }
      if (items.length >= ctx.limit) break;
    }
    return items;
  }
  normalize(raw: RssEntry): NormalizedDiscoveryRecord {
    return {
      provider: "rss",
      externalId: raw.id,
      name: sanitizeUntrustedText(raw.title, 140).text,
      description: sanitizeUntrustedText(raw.summary || raw.title, 800).text,
      websiteUrl: raw.link,
      stars: 0,
      topics: ["rss"],
      archived: false,
      sourceUrl: raw.link,
      retrievedAt: new Date().toISOString(),
      rawSummary: { link: raw.link },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    if (!rec.websiteUrl) return { valid: false };
    try { await assertSafeOutboundUrl(rec.websiteUrl); return { valid: true }; } catch { return { valid: false, reason: "Unsafe URL" }; }
  }
}

class AuthorizedApiNoticeConnector implements SourceConnector<NormalizedDiscoveryRecord> {
  private readonly limiter: BoundedTokenBucket;
  constructor(private readonly meta: SourceMetadata, private readonly envKey: string) {
    this.limiter = new BoundedTokenBucket(meta.rateLimitPerMinute);
  }
  getSourceMetadata() { return this.meta; }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext): Promise<NormalizedDiscoveryRecord[]> {
    if (this.meta.provider === "web_search") {
      if (!ctx.externalSearchUrl || !ctx.externalSearchApiKey) {
        throw new Error(`Connector '${this.meta.provider}' requires EXTERNAL_SEARCH_URL and EXTERNAL_SEARCH_API_KEY.`);
      }
      const res = await queryExternalSearchFallback(ctx.queryOrUrl, {
        externalSearchUrl: ctx.externalSearchUrl,
        externalSearchApiKey: ctx.externalSearchApiKey,
      } as never);
      return res.map((r) => ({
        provider: "web_search",
        externalId: r.url,
        name: sanitizeUntrustedText(r.title, 120).text,
        description: sanitizeUntrustedText(r.snippet, 600).text,
        websiteUrl: r.url,
        stars: 0,
        topics: ["web"],
        archived: false,
        sourceUrl: r.url,
        retrievedAt: new Date().toISOString(),
        rawSummary: { external: true },
      }));
    }

    const token = process.env[this.envKey];
    if (!token) {
      throw new Error(`Connector '${this.meta.provider}' requires authorized API credentials (${this.envKey}).`);
    }

    if (this.meta.provider === "reddit") {
      const res = await fetch(
        `https://oauth.reddit.com/search.json?q=${encodeURIComponent(ctx.queryOrUrl)}&limit=${Math.min(15, ctx.limit)}`,
        {
          headers: { Authorization: `Bearer ${token}`, "User-Agent": "OrbitDiscovery/1.0" },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (!res.ok) throw new Error(`Reddit API returned ${res.status}`);
      const data = (await res.json()) as { data?: { children?: Array<{ data: { id: string; title: string; url: string; selftext?: string; ups?: number; permalink: string } }> } };
      return (data.data?.children || []).map((c) => ({
        provider: "reddit",
        externalId: c.data.id,
        name: sanitizeUntrustedText(c.data.title, 140).text,
        description: sanitizeUntrustedText(c.data.selftext || c.data.title, 700).text,
        websiteUrl: c.data.url,
        stars: c.data.ups || 0,
        topics: ["reddit"],
        archived: false,
        sourceUrl: `https://reddit.com${c.data.permalink}`,
        retrievedAt: new Date().toISOString(),
        rawSummary: { permalink: c.data.permalink },
      }));
    }

    if (this.meta.provider === "discord") {
      const channelId = ctx.queryOrUrl.trim();
      const res = await fetch(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages?limit=${Math.min(20, ctx.limit)}`, {
        headers: { Authorization: `Bot ${token}`, "User-Agent": "OrbitDiscoveryBot/1.0" },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`Discord API returned ${res.status}`);
      const msgs = (await res.json()) as Array<{ id: string; content: string }>;
      return msgs
        .map((m) => {
          const urlMatch = m.content.match(/https?:\/\/[^\s)]+/i)?.[0];
          if (!urlMatch) return null;
          return {
            provider: "discord" as const,
            externalId: m.id,
            name: sanitizeUntrustedText(m.content.slice(0, 80), 80).text,
            description: sanitizeUntrustedText(m.content, 700).text,
            websiteUrl: urlMatch,
            stars: 0,
            topics: ["discord"],
            archived: false,
            sourceUrl: `https://discord.com/channels/@me/${channelId}/${m.id}`,
            retrievedAt: new Date().toISOString(),
            rawSummary: { channelId },
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }

    if (this.meta.provider === "instagram") {
      const res = await fetch(
        `https://graph.instagram.com/me/media?fields=id,caption,permalink,timestamp&access_token=${encodeURIComponent(token)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) throw new Error(`Instagram Graph API returned ${res.status}`);
      const payload = (await res.json()) as { data?: Array<{ id: string; caption?: string; permalink?: string; timestamp?: string }> };
      return (payload.data || []).slice(0, ctx.limit).map((p) => ({
        provider: "instagram",
        externalId: p.id,
        name: sanitizeUntrustedText((p.caption || "Instagram Tech Tool").slice(0, 80), 80).text,
        description: sanitizeUntrustedText(p.caption || "", 700).text,
        websiteUrl: p.permalink,
        stars: 0,
        topics: ["instagram"],
        lastPushedAt: p.timestamp,
        archived: false,
        sourceUrl: p.permalink || "https://instagram.com",
        retrievedAt: new Date().toISOString(),
        rawSummary: { timestamp: p.timestamp },
      }));
    }

    return [];
  }
  normalize(raw: NormalizedDiscoveryRecord) { return raw; }
  async validate(rec: NormalizedDiscoveryRecord) {
    if (!rec.websiteUrl) return { valid: false, reason: "No URL found" };
    try { await assertSafeOutboundUrl(rec.websiteUrl); return { valid: true }; } catch { return { valid: false, reason: "Unsafe URL" }; }
  }
}

class AwesomeListConnector implements SourceConnector<{ entry: ReturnType<typeof parseAwesomeMarkdownEntries>["entries"][number]; nextOffset: number; sourceUrl: string }> {
  private readonly limiter = new BoundedTokenBucket(15);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "awesome_list",
      displayName: "Curated GitHub Awesome Lists",
      reliabilityTier: "secondary",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 15,
      notes: "Parses raw GitHub Markdown lists (awesome-selfhosted, public-apis, free-for-dev, etc.) with incremental checkpoints.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext) {
    const rawUrl = ctx.queryOrUrl.trim();
    const offset = Number(ctx.checkpoint || "0") || 0;
    const md = await retryWithBackoff(async () => {
      const res = await safeFetchWithRedirectCheck(rawUrl, {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": "OrbitDiscovery-AwesomeCollector/1.0" },
      });
      if (!res.ok) throw new Error(`Awesome list fetch failed (${res.status})`);
      return (await res.text()).slice(0, 1_500_000);
    });
    const parsed = parseAwesomeMarkdownEntries(md, rawUrl.split("/").slice(-3, -1).join("-"), offset, ctx.limit);
    return parsed.entries.map((entry) => ({ entry, nextOffset: parsed.nextOffset, sourceUrl: rawUrl }));
  }
  normalize(raw: { entry: ReturnType<typeof parseAwesomeMarkdownEntries>["entries"][number]; nextOffset: number; sourceUrl: string }): NormalizedDiscoveryRecord {
    return {
      provider: "awesome_list",
      externalId: raw.entry.externalId,
      name: raw.entry.name,
      description: raw.entry.description,
      repositoryUrl: raw.entry.repositoryUrl,
      websiteUrl: raw.entry.websiteUrl,
      licence: raw.entry.licence,
      stars: 0,
      topics: raw.entry.categoryHint ? [raw.entry.categoryHint] : [],
      archived: false,
      sourceUrl: raw.sourceUrl,
      retrievedAt: new Date().toISOString(),
      rawSummary: {
        categoryHint: raw.entry.categoryHint,
        claimedLicence: raw.entry.licence,
        _nextCheckpoint: String(raw.nextOffset),
      },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    const target = rec.repositoryUrl || rec.websiteUrl;
    if (!target) return { valid: false, reason: "Missing repository or website URL" };
    try { await assertSafeOutboundUrl(target); return { valid: true }; } catch { return { valid: false, reason: "Failed SSRF check" }; }
  }
}

interface EcosystemsProjectRow {
  id: number;
  url?: string;
  project_url?: string;
  html_url?: string;
  language?: string;
  keywords?: string[];
  categories?: string[];
  repository?: {
    full_name?: string;
    description?: string | null;
    archived?: boolean;
    pushed_at?: string;
    stargazers_count?: number;
    forks_count?: number;
    open_issues_count?: number;
    default_branch?: string;
    license?: string;
  };
}

class EcosystemsConnector implements SourceConnector<{ row: EcosystemsProjectRow; nextPage: number }> {
  private readonly limiter = new BoundedTokenBucket(20);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "ecosystems",
      displayName: "awesome.ecosyste.ms Public API",
      reliabilityTier: "secondary",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 20,
      notes: "Official awesome.ecosyste.ms/api/v1/projects paginated JSON API.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext) {
    const page = Math.max(1, Number(ctx.checkpoint || "1") || 1);
    const endpoint = ctx.queryOrUrl.startsWith("http")
      ? ctx.queryOrUrl
      : "https://awesome.ecosyste.ms/api/v1/projects";
    const u = new URL(endpoint);
    u.searchParams.set("page", String(page));
    u.searchParams.set("per_page", String(Math.min(25, ctx.limit)));
    const rows = await retryWithBackoff(async () => {
      const res = await safeFetchWithRedirectCheck(u.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        headers: { Accept: "application/json", "User-Agent": "OrbitDiscovery-Ecosystems/1.0" },
      });
      if (!res.ok) throw new Error(`ecosyste.ms API returned ${res.status}`);
      return (await res.json()) as EcosystemsProjectRow[];
    });
    return rows.map((row) => ({ row, nextPage: page + 1 }));
  }
  normalize(raw: { row: EcosystemsProjectRow; nextPage: number }): NormalizedDiscoveryRecord | null {
    const r = raw.row;
    const repoUrl = r.url?.startsWith("http") ? r.url : undefined;
    const name = sanitizeUntrustedText(r.repository?.full_name?.split("/").pop() || r.url || `eco-${r.id}`, 120).text;
    const desc = sanitizeUntrustedText(r.repository?.description || `${name} listed on awesome.ecosyste.ms`, 800).text;
    if (!repoUrl && !r.project_url) return null;
    return {
      provider: "ecosystems",
      externalId: String(r.id),
      name,
      description: desc,
      repositoryUrl: repoUrl,
      websiteUrl: r.project_url?.startsWith("http") ? r.project_url : undefined,
      licence: r.repository?.license,
      stars: r.repository?.stargazers_count || 0,
      topics: [...(r.categories || []), ...(r.keywords || [])].slice(0, 6),
      language: r.language || undefined,
      lastPushedAt: r.repository?.pushed_at,
      archived: Boolean(r.repository?.archived),
      sourceUrl: r.html_url || "https://awesome.ecosyste.ms/",
      retrievedAt: new Date().toISOString(),
      rawSummary: {
        fullName: r.repository?.full_name,
        forks: r.repository?.forks_count,
        openIssues: r.repository?.open_issues_count,
        defaultBranch: r.repository?.default_branch,
        _nextCheckpoint: String(raw.nextPage),
      },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    const target = rec.repositoryUrl || rec.websiteUrl;
    if (!target) return { valid: false };
    try { await assertSafeOutboundUrl(target); return { valid: true }; } catch { return { valid: false, reason: "Unsafe URL" }; }
  }
}

interface DevShelfItem {
  name: string;
  repo?: string;
  url?: string;
  category?: string;
  description?: string;
  language?: string;
  license?: string;
  statusTags?: string[];
}

class DevShelfConnector implements SourceConnector<{ item: DevShelfItem; nextOffset: number }> {
  private readonly limiter = new BoundedTokenBucket(15);
  getSourceMetadata(): SourceMetadata {
    return {
      provider: "devshelf",
      displayName: "DevShelf Public JSON Directory",
      reliabilityTier: "secondary",
      requiresCredentials: false,
      credentialEnvVars: [],
      rateLimitPerMinute: 15,
      notes: "Official devshelf.ritualdev.in/data.json structured directory dataset.",
    };
  }
  async handleRateLimit() { return this.limiter.allow(); }
  reportErrors(err: unknown) { return standardErrorReport(err); }
  async collect(ctx: ConnectorCollectContext) {
    const offset = Number(ctx.checkpoint || "0") || 0;
    const url = ctx.queryOrUrl.startsWith("http") ? ctx.queryOrUrl : "https://devshelf.ritualdev.in/data.json";
    const data = await retryWithBackoff(async () => {
      const res = await safeFetchWithRedirectCheck(url, {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        headers: { Accept: "application/json", "User-Agent": "OrbitDiscovery-DevShelf/1.0" },
      });
      if (!res.ok) throw new Error(`DevShelf data.json returned ${res.status}`);
      return (await res.json()) as { resources?: DevShelfItem[] };
    });
    const list = Array.isArray(data.resources) ? data.resources : [];
    const safeOffset = list.length > 0 ? offset % list.length : 0;
    const slice = list.slice(safeOffset, safeOffset + ctx.limit);
    const nextOffset = list.length > 0 ? (safeOffset + slice.length) % list.length : 0;
    return slice.map((item) => ({ item, nextOffset }));
  }
  normalize(raw: { item: DevShelfItem; nextOffset: number }): NormalizedDiscoveryRecord | null {
    const it = raw.item;
    const repoUrl = it.repo?.startsWith("http") ? it.repo : undefined;
    const webUrl = it.url?.startsWith("http") ? it.url : undefined;
    if (!it.name || (!repoUrl && !webUrl)) return null;
    return {
      provider: "devshelf",
      externalId: `${it.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: sanitizeUntrustedText(it.name, 120).text,
      description: sanitizeUntrustedText(it.description || it.name, 600).text,
      repositoryUrl: repoUrl,
      websiteUrl: webUrl,
      licence: it.license,
      stars: 0,
      topics: [it.category, ...(it.statusTags || [])].filter(Boolean).slice(0, 6) as string[],
      language: it.language?.split("/")[0]?.trim() || undefined,
      archived: false,
      sourceUrl: "https://devshelf.ritualdev.in/directory.html",
      retrievedAt: new Date().toISOString(),
      rawSummary: { category: it.category, _nextCheckpoint: String(raw.nextOffset) },
    };
  }
  async validate(rec: NormalizedDiscoveryRecord) {
    const target = rec.repositoryUrl || rec.websiteUrl;
    if (!target) return { valid: false };
    try { await assertSafeOutboundUrl(target); return { valid: true }; } catch { return { valid: false, reason: "Unsafe URL" }; }
  }
}

export class SourceConnectorRegistry {
  private readonly connectors = new Map<ConnectorProvider, SourceConnector>();

  constructor() {
    this.register(new GitHubConnector());
    this.register(new GitLabConnector());
    this.register(new CodebergConnector());
    this.register(new AwesomeListConnector());
    this.register(new EcosystemsConnector());
    this.register(new DevShelfConnector());
    this.register(new HackerNewsConnector());
    this.register(new RssConnector());
    this.register(
      new AuthorizedApiNoticeConnector(
        {
          provider: "web_search",
          displayName: "Authorized External Search Provider",
          reliabilityTier: "secondary",
          requiresCredentials: true,
          credentialEnvVars: ["EXTERNAL_SEARCH_URL", "EXTERNAL_SEARCH_API_KEY"],
          rateLimitPerMinute: 12,
          notes: "Configured Serper/Tavily/Google search endpoint (no HTML scraping).",
        },
        "EXTERNAL_SEARCH_API_KEY"
      )
    );
    this.register(
      new AuthorizedApiNoticeConnector(
        {
          provider: "reddit",
          displayName: "Reddit OAuth Search API",
          reliabilityTier: "discovery_only",
          requiresCredentials: true,
          credentialEnvVars: ["REDDIT_OAUTH_TOKEN"],
          rateLimitPerMinute: 15,
          notes: "Official oauth.reddit.com search endpoint only; respects rate limits.",
        },
        "REDDIT_OAUTH_TOKEN"
      )
    );
    this.register(
      new AuthorizedApiNoticeConnector(
        {
          provider: "discord",
          displayName: "Discord Authorized Bot Channel Feed",
          reliabilityTier: "discovery_only",
          requiresCredentials: true,
          credentialEnvVars: ["DISCORD_BOT_TOKEN"],
          rateLimitPerMinute: 10,
          notes: "Reads only channels in servers where the bot is explicitly authorized.",
        },
        "DISCORD_BOT_TOKEN"
      )
    );
    this.register(
      new AuthorizedApiNoticeConnector(
        {
          provider: "instagram",
          displayName: "Instagram Graph API (Authorized Account)",
          reliabilityTier: "discovery_only",
          requiresCredentials: true,
          credentialEnvVars: ["INSTAGRAM_ACCESS_TOKEN"],
          rateLimitPerMinute: 10,
          notes: "Official Meta Graph API for authorized publisher accounts only.",
        },
        "INSTAGRAM_ACCESS_TOKEN"
      )
    );
  }

  register(connector: SourceConnector) {
    this.connectors.set(connector.getSourceMetadata().provider, connector);
  }

  get(provider: string): SourceConnector | undefined {
    return this.connectors.get(provider as ConnectorProvider);
  }

  listMetadata(): SourceMetadata[] {
    return [...this.connectors.values()].map((c) => c.getSourceMetadata());
  }
}

export const defaultConnectorRegistry = new SourceConnectorRegistry();
