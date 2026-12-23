import { ImageResponse } from "next/og";
import { PRODUCT_NAME } from "@/lib/config";
import type { Project } from "@/types/discovery";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001").replace(/\/+$/, "");

export default async function ProjectOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let project: Project | null = null;
  try {
    const res = await fetch(`${API_BASE}/api/v1/projects/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { project: Project };
      project = json.project;
    }
  } catch {}

  const title = project?.name || slug;
  const desc = project?.shortDescription || "Open-source software & free tools directory";
  const meta = project ? `${project.category} · ${project.licence} · ${project.pricing}` : PRODUCT_NAME;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #0a0a0a 0%, #14141d 65%, #1d1410 100%)",
          color: "#f5f5f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: "22px", color: "#FF7A18", fontWeight: 700 }}>
          {PRODUCT_NAME} · {meta}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "64px", fontWeight: 700, letterSpacing: "-0.04em" }}>{title}</div>
          <div style={{ fontSize: "26px", color: "#a1a1aa", lineHeight: 1.4 }}>{desc}</div>
        </div>
        <div style={{ fontSize: "18px", color: "#3DDC84" }}>
          {project?.verification?.repositoryVerified ? "✓ Repository verified listing" : "Community software directory"}
        </div>
      </div>
    ),
    size
  );
}
