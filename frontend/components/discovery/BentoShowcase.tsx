"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { CardVectorArt, formatCompactStars } from "@/components/discovery/ProjectCard";
import { ShieldCheckGlyph } from "@/components/ui/Icons";
import { ORBIT_EASE } from "@/lib/motion";
import type { Project } from "@/types/discovery";

export function BentoShowcase({ items }: { items: Project[] }) {
  if (!items || items.length === 0) return null;
  const [lead, ...rest] = items.slice(0, 5);

  return (
    <div className="bento-grid">
      {lead && (
        <m.div
          whileHover={{ y: -3 }}
          transition={{ duration: 0.25, ease: ORBIT_EASE }}
          className="bento-cell bento-lead"
        >
          <Link href={`/project/${lead.slug}`} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", padding: "22px", position: "relative" }}>
            <CardVectorArt color={lead.color} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", position: "relative", zIndex: 2 }}>
              <span className="badge badge-success">
                ● #1 Spotlight · {lead.category}
              </span>
              {lead.metrics.stars > 0 && (
                <span style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.04em", color: "rgba(20,20,20,0.22)" }}>
                  ★ {formatCompactStars(lead.metrics.stars)}
                </span>
              )}
            </div>

            <div style={{ position: "relative", zIndex: 2, marginTop: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                <div className={`stage-emblem mark-${lead.color}`}>{lead.mark}</div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                    <h3 style={{ margin: 0, fontSize: "24px", fontWeight: 700, letterSpacing: "-0.03em" }}>{lead.name}</h3>
                    {lead.verification?.repositoryVerified && (
                      <ShieldCheckGlyph className="w-4 h-4 text-[#3DDC84]" />
                    )}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                    {lead.type} · {lead.licence} · {lead.pricing} · {lead.hosting[0] || "Self-hosted"}
                  </div>
                </div>
              </div>
              <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: "14px", maxWidth: "460px", lineHeight: 1.55 }}>
                {lead.shortDescription}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {lead.technologies.slice(0, 4).map((tech) => (
                  <span key={tech} className="tag">{tech}</span>
                ))}
              </div>
            </div>
          </Link>
        </m.div>
      )}

      {rest.map((item, idx) => (
        <m.div
          key={item.slug}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.25, ease: ORBIT_EASE }}
          className="bento-cell"
        >
          <Link href={`/project/${item.slug}`} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", padding: "16px", position: "relative" }}>
            <CardVectorArt color={item.color} />
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", position: "relative", zIndex: 2 }}>
              <span style={{ fontSize: "26px", fontWeight: 800, color: "rgba(20,20,20,0.14)", lineHeight: 1 }}>
                #{idx + 2}
              </span>
              {item.metrics.stars > 0 && (
                <span style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text-2)" }}>
                  ★ {formatCompactStars(item.metrics.stars)}
                </span>
              )}
            </div>

            <div style={{ position: "relative", zIndex: 2, marginTop: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                <span style={{ fontWeight: 650, fontSize: "15px", letterSpacing: "-0.02em" }}>{item.name}</span>
                {item.verification?.repositoryVerified && <ShieldCheckGlyph className="w-3.5 h-3.5 text-[#3DDC84]" />}
              </div>
              <p className="project-description" style={{ margin: "0 0 8px", fontSize: "12px" }}>
                {item.shortDescription}
              </p>
              <div style={{ fontSize: "11px", color: "var(--text-3)" }}>
                {item.category} · {item.licence}
              </div>
            </div>
          </Link>
        </m.div>
      ))}
    </div>
  );
}
