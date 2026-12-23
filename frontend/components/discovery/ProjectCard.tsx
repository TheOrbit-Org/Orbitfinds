"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/layout/AuthProvider";
import { BookmarkGlyph, ShieldCheckGlyph } from "@/components/ui/Icons";
import { ORBIT_EASE } from "@/lib/motion";
import type { Project } from "@/types/discovery";

export function formatCompactStars(stars: number): string {
  if (!stars) return "";
  if (stars >= 1000) return `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k`;
  return `${stars}`;
}

export function CardVectorArt({ color }: { color: string }) {
  const strokeMap: Record<string, string> = {
    orange: "#FF7A18",
    green: "#3DDC84",
    blue: "#5B9DFF",
    coral: "#FF5C5C",
    amber: "#F5B93B",
    lilac: "#8B5CF6",
    violet: "#8B5CF6",
  };
  const stroke = strokeMap[color] || "#8B5CF6";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 140"
      fill="none"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        opacity: 0.35,
        pointerEvents: "none",
      }}
    >
      <defs>
        <radialGradient id={`glow-${color}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="140" fill={`url(#glow-${color})`} />
      <g stroke="rgba(20,20,20,0.08)" strokeWidth="1">
        <path d="M40 24v92M80 18v104M120 30v80M160 16v108M200 26v88M240 20v100M280 28v84M320 22v96" />
      </g>
      <path
        d="M0 98 C 60 88, 95 44, 150 62 C 205 80, 250 32, 360 54"
        stroke={stroke}
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <circle cx="180" cy="68" r="46" stroke="rgba(20,20,20,0.08)" strokeDasharray="3 4" />
    </svg>
  );
}

export function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, savedSlugs, toggleSaved } = useAuth();
  const isSaved = savedSlugs.includes(project.slug);
  const isVerified =
    project.verification?.repositoryVerified && project.verification?.officialWebsiteChecked;
  const needsVerifyNotice =
    project.verification?.licenceChecked === false ||
    /^(other|unknown|none|missing|noassertion)/i.test((project.licence || "").trim()) ||
    /\b(missing|caution|unverified)\b/i.test(`${project.licence || ""} ${project.verification?.notes || ""}`);

  function handleSaveClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      router.push(`/login?next=${encodeURIComponent(pathname || `/project/${project.slug}`)}`);
      return;
    }
    void toggleSaved(project.slug);
  }

  if (featured) {
    return (
      <m.div
        className="project-card-wrap"
        whileHover={{ y: -4 }}
        whileTap={{ scale: 0.99 }}
        transition={{ duration: 0.22, ease: ORBIT_EASE }}
      >
        <article className="featured-card">
          <Link className="featured-stage" href={`/project/${project.slug}`}>
            <CardVectorArt color={project.color} />
            <span className="status-chip">
              {project.editorsPick ? "★ Starred pick" : "● Daily Hot"}
            </span>
            {project.metrics.stars > 0 && (
              <span className="featured-metric">{formatCompactStars(project.metrics.stars)}</span>
            )}
            <div className={`stage-emblem mark-${project.color}`} aria-hidden="true">
              {project.mark}
            </div>
          </Link>

          <Link href={`/project/${project.slug}`} style={{ padding: "14px 18px 18px", display: "block" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11.5px", color: "var(--text-2)", marginBottom: "6px", flexWrap: "wrap" }}>
              <span>{project.category}</span>
              <span>·</span>
              <span>{project.licence}</span>
              <span>·</span>
              <span>{project.pricing} ↗</span>
              {needsVerifyNotice && (
                <span
                  className="badge badge-warning"
                  title="Non-standard or unverified licence — review source and release before installing."
                  style={{ fontSize: "10px", padding: "1px 7px" }}
                >
                  ⚠ Verify before download
                </span>
              )}
            </div>
            <h3
              style={{
                margin: 0,
                fontSize: "16px",
                fontWeight: 650,
                lineHeight: 1.35,
                letterSpacing: "-0.02em",
                color: "var(--text)",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {project.name} — <span style={{ fontWeight: 400, color: "var(--text-2)" }}>{project.shortDescription}</span>
            </h3>
          </Link>
        </article>

        <button
          type="button"
          className={`save-button ${isSaved ? "is-saved" : ""}`}
          onClick={handleSaveClick}
          aria-label={`${isSaved ? "Remove" : "Save"} ${project.name}`}
          title={isSaved ? "Saved" : "Save project"}
          style={{ top: "12px", right: "12px" }}
        >
          <BookmarkGlyph className="w-3.5 h-3.5" />
        </button>
      </m.div>
    );
  }

  return (
    <m.div
      className="project-card-wrap"
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.22, ease: ORBIT_EASE }}
    >
      <article className="project-card">
        <Link className="card-visual-stage" href={`/project/${project.slug}`}>
          <CardVectorArt color={project.color} />
          <div className={`stage-emblem mark-${project.color}`} aria-hidden="true">
            {project.mark}
          </div>
          <div style={{ position: "relative", zIndex: 2, minWidth: 0, paddingRight: "32px" }}>
            <div style={{ fontSize: "11px", color: "var(--text-2)", fontWeight: 500 }}>
              {project.category}
            </div>
            <div style={{ fontSize: "11px", color: "var(--text-3)", fontFamily: "var(--mono)" }}>
              {project.type} · {project.licence}
            </div>
          </div>
        </Link>

        <div className="card-body">
          <Link href={`/project/${project.slug}`} style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "6px", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 650, letterSpacing: "-0.02em", color: "var(--text)" }}>
              {project.name}
            </h3>
            {isVerified && !needsVerifyNotice && (
              <span title="Repository and official website verified" style={{ color: "var(--success)", display: "inline-flex" }}>
                <ShieldCheckGlyph className="w-3.5 h-3.5" />
              </span>
            )}
            {needsVerifyNotice && (
              <span
                className="badge badge-warning"
                title="Non-standard or unverified licence — review source and release before installing."
                style={{ fontSize: "10px", padding: "1px 7px" }}
              >
                ⚠ Verify before download
              </span>
            )}
            {project.editorsPick && (
              <span className="badge badge-warning" style={{ fontSize: "10px", padding: "1px 7px" }}>
                ★ Starred
              </span>
            )}
          </Link>

          <p className="project-description">{project.shortDescription}</p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginBottom: "12px" }}>
            {[...new Set([...project.tags.slice(0, 2), ...(project.languages[0] ? [project.languages[0]] : [])])].map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: "auto",
              paddingTop: "10px",
              borderTop: "1px solid rgba(20,20,20,0.12)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11.5px", color: "var(--text-2)" }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: project.pricing === "Free" ? "var(--success)" : "var(--warning)" }} />
              {project.pricing} · {project.hosting[0] || "Local"}
              {project.metrics.stars > 0 && ` · ★ ${formatCompactStars(project.metrics.stars)}`}
            </span>
            <Link href={`/project/${project.slug}`} style={{ fontSize: "12px", fontWeight: 600, color: "var(--text)" }}>
              Explore <span style={{ color: "var(--accent-from)" }}>→</span>
            </Link>
          </div>
        </div>
      </article>

      <button
        type="button"
        className={`save-button ${isSaved ? "is-saved" : ""}`}
        onClick={handleSaveClick}
        aria-label={`${isSaved ? "Remove" : "Save"} ${project.name}`}
        title={isSaved ? "Saved" : "Save project"}
      >
        <BookmarkGlyph className="w-3.5 h-3.5" />
      </button>
    </m.div>
  );
}
