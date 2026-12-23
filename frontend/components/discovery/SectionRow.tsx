"use client";

import { useEffect, useRef, useState } from "react";
import { ProjectCard } from "@/components/discovery/ProjectCard";
import { ChevronLeftGlyph, ChevronRightGlyph } from "@/components/ui/Icons";
import type { Project } from "@/types/discovery";

export function SectionRow({
  title,
  subtitle,
  items,
  featured = false,
}: {
  title?: string;
  subtitle?: string;
  items: Project[];
  featured?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  function syncButtons() {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }

  useEffect(() => {
    syncButtons();
    window.addEventListener("resize", syncButtons);
    return () => window.removeEventListener("resize", syncButtons);
  }, [items.length]);

  if (!items || items.length === 0) return null;

  return (
    <div style={{ position: "relative" }}>
      {title && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "14px", gap: "12px" }}>
          <div>
            <h2 style={{ fontSize: "20px", fontWeight: 650, margin: 0, letterSpacing: "-0.025em" }}>{title}</h2>
            {subtitle && <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-2)" }}>{subtitle}</p>}
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              className="sidebar-collapse-btn"
              disabled={!canLeft}
              onClick={() => scrollRef.current?.scrollBy({ left: -560, behavior: "smooth" })}
              aria-label="Scroll left"
              style={{ opacity: canLeft ? 1 : 0.35 }}
            >
              <ChevronLeftGlyph className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="sidebar-collapse-btn"
              disabled={!canRight}
              onClick={() => scrollRef.current?.scrollBy({ left: 560, behavior: "smooth" })}
              aria-label="Scroll right"
              style={{ opacity: canRight ? 1 : 0.35 }}
            >
              <ChevronRightGlyph className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div ref={scrollRef} className="featured-row" onScroll={syncButtons}>
        {items.map((proj) => (
          <ProjectCard key={proj.slug} project={proj} featured={featured} />
        ))}
      </div>
    </div>
  );
}
