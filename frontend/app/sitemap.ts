import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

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
  try {
    const seen = new Set<string>();
    const pageSize = 100;
    const maxPages = 10;

    for (let page = 1; page <= maxPages; page++) {
      const res = await fetch(`${apiUrl}/api/v1/projects?limit=${pageSize}&page=${page}`, {
        signal: AbortSignal.timeout(3000),
        cache: "no-store",
      });
      if (!res.ok) break;

      const data = (await res.json()) as {
        items?: Array<{ slug: string; updatedAt?: string }>;
        totalPages?: number;
      };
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
  } catch {
    // Return static + whatever project routes were fetched before timeout
  }

  return [...staticRoutes, ...projectRoutes];
}
