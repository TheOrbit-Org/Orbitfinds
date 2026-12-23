import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { ProjectDetailClient } from "@/components/project/ProjectDetailClient";
import { PRODUCT_NAME } from "@/lib/config";
import type { Project } from "@/types/discovery";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001").replace(/\/+$/, "");

async function fetchProjectServer(slug: string): Promise<{
  project: Project;
  related: Project[];
  alternatives: Project[];
} | null> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/projects/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 120 },
    });
    if (!res.ok) return null;
    return (await res.json()) as { project: Project; related: Project[]; alternatives: Project[] };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchProjectServer(slug);
  if (!data?.project) {
    return {
      title: `Project Details`,
      description: `Inspect open-source and free software listings on ${PRODUCT_NAME}.`,
    };
  }
  const p = data.project;
  return {
    title: `${p.name} — ${p.category} (${p.licence})`,
    description: p.shortDescription,
    keywords: [p.name, p.category, ...p.tags, ...p.technologies, ...p.languages, ...(p.alternativesTo || [])],
    openGraph: {
      title: `${p.name} on ${PRODUCT_NAME}`,
      description: p.shortDescription,
      type: "article",
      url: `/project/${p.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${p.name} — ${p.category}`,
      description: p.shortDescription,
    },
    alternates: {
      canonical: `/project/${p.slug}`,
    },
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await fetchProjectServer(slug);

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://orbitfinds.theorbit.in").replace(/\/+$/, "");
  const jsonLd = data?.project
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SoftwareApplication",
            name: data.project.name,
            description: data.project.shortDescription,
            applicationCategory: data.project.category,
            operatingSystem: data.project.platforms.join(", "),
            url: data.project.website || data.project.repository,
            ...(data.project.repository ? { codeRepository: data.project.repository } : {}),
            ...(data.project.licence && data.project.licence !== "Unknown" ? { license: data.project.licence } : {}),
            isAccessibleForFree: data.project.pricing === "Free",
            offers: {
              "@type": "Offer",
              price: data.project.pricing === "Free" ? "0" : undefined,
              priceCurrency: "USD",
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
              {
                "@type": "ListItem",
                position: 2,
                name: data.project.category,
                item: `${baseUrl}/discover?category=${encodeURIComponent(data.project.category)}`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: data.project.name,
                item: `${baseUrl}/project/${data.project.slug}`,
              },
            ],
          },
        ],
      }
    : null;

  return (
    <div style={{ position: "relative", overflowX: "hidden", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <div className="ambient-glow ambient-glow-orange" />
      <div className="ambient-glow ambient-glow-violet" />
      <MarketingNavbar />
      <main className="mkt-container" style={{ flex: 1, width: "100%", maxWidth: "1100px", paddingTop: "32px", paddingBottom: "72px" }}>
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
        <Link href="/discover" className="btn btn-ghost" style={{ height: "32px", padding: "0 10px", marginBottom: "14px", fontSize: "12.5px" }}>
          ← Back to Discover
        </Link>
        <ProjectDetailClient
          slug={slug}
          initialProject={data?.project ?? null}
          initialRelated={data?.related ?? []}
          initialAlternatives={data?.alternatives ?? []}
        />
      </main>
      <MarketingFooter />
    </div>
  );
}
