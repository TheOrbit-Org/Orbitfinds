import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

async function fetchProjectsPage(apiUrl: string, page: number, pageSize: number) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${apiUrl}/api/v1/projects?limit=${pageSize}&page=${page}`, {
        signal: AbortSignal.timeout(10000),
        next: { revalidate: 3600 },
      });
      if (!res.ok) return null;
      return (await res.json()) as {
        items?: Array<{ slug: string; updatedAt?: string }>;
        totalPages?: number;
      };
    } catch {
      if (attempt === 1) return null;
    }
  }
  return null;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://orbitfinds.theorbit.in").replace(/\/+$/, "");
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001").replace(/\/+$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    { path: "", freq: "daily" as const, priority: 1.0 },
    { path: "/discover", freq: "daily" as const, priority: 0.9 },
    { path: "/submit", freq: "weekly" as const, priority: 0.8 },
    { path: "/verification", freq: "monthly" as const, priority: 0.7 },
    { path: "/about", freq: "monthly" as const, priority: 0.7 },
    { path: "/contact", freq: "monthly" as const, priority: 0.6 },
    { path: "/terms", freq: "yearly" as const, priority: 0.4 },
    { path: "/privacy", freq: "yearly" as const, priority: 0.4 },
  ].map((r) => ({
    url: `${base}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.freq,
    priority: r.priority,
  }));

  const projectRoutes: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  const pageSize = 100;
  const maxPages = 10;

  for (let page = 1; page <= maxPages; page++) {
    const data = await fetchProjectsPage(apiUrl, page, pageSize);
    if (!data) break;
    const items = data.items || [];
    if (items.length === 0) break;

    for (const p of items) {
      if (!p.slug || seen.has(p.slug)) continue;
      seen.add(p.slug);
      projectRoutes.push({
        url: `${base}/project/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    if (items.length < pageSize || (typeof data.totalPages === "number" && page >= data.totalPages)) {
      break;
    }
  }

  return [...staticRoutes, ...projectRoutes];
}
