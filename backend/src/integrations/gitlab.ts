import type { DiscoveredRepoRecord } from "./github.js";

interface GitLabProjectItem {
  id: number;
  name: string;
  path_with_namespace: string;
  description: string | null;
  web_url: string;
  star_count: number;
  forks_count: number;
  topics?: string[];
  last_activity_at?: string;
  archived?: boolean;
  license?: { key?: string; name?: string } | null;
}

export async function searchGitLabProjects(
  query: string,
  token?: string,
  perPage = 10
): Promise<DiscoveredRepoRecord[]> {
  const url = new URL("https://gitlab.com/api/v4/projects");
  url.searchParams.set("search", query);
  url.searchParams.set("order_by", "star_count");
  url.searchParams.set("sort", "desc");
  url.searchParams.set("visibility", "public");
  url.searchParams.set("per_page", String(Math.min(25, Math.max(1, perPage))));

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "Orbit-Discovery-Indexer/1.0",
  };
  if (token) {
    headers["PRIVATE-TOKEN"] = token;
  }

  const res = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(10000),
  });

  if (res.status === 429) {
    throw new Error("GitLab API rate limit encountered (429).");
  }
  if (!res.ok) {
    throw new Error(`GitLab API returned status ${res.status}.`);
  }

  const items = (await res.json()) as GitLabProjectItem[];
  return items.map((item) => ({
    externalId: String(item.id),
    provider: "gitlab",
    name: item.name,
    fullName: item.path_with_namespace,
    description: (item.description || "").trim().slice(0, 400),
    repositoryUrl: item.web_url,
    licence: item.license?.name || item.license?.key || undefined,
    stars: item.star_count || 0,
    forks: item.forks_count || 0,
    topics: Array.isArray(item.topics) ? item.topics.slice(0, 12) : [],
    lastPushedAt: item.last_activity_at,
    archived: Boolean(item.archived),
    rawSummary: {
      path_with_namespace: item.path_with_namespace,
      stars: item.star_count,
      forks: item.forks_count,
      last_activity_at: item.last_activity_at,
    },
  }));
}
