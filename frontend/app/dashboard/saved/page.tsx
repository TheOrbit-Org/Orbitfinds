"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProjectCard } from "@/components/discovery/ProjectCard";
import { CloseGlyph, SearchGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import type { Project } from "@/types/discovery";

export default function SavedProjectsPage() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      setLoading(true);
      setError(null);
      discoveryApi
        .listSaved(query)
        .then((res) => {
          if (active) setItems(res.items);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load saved projects.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query]);

  return (
    <div>
      <div className="dash-header">
        <div>
          <span className="eyebrow">BOOKMARKS</span>
          <h1>
            Saved projects{" "}
            {!loading && <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>{items.length}</span>}
          </h1>
          <p className="dash-sub">Your bookmarked open-source tools, APIs, and services.</p>
        </div>
        <Link className="btn btn-glass" href="/discover">
          Browse Finds →
        </Link>
      </div>

      <div className="search-inline" style={{ marginBottom: "20px" }}>
        <SearchGlyph />
        <input
          aria-label="Search saved projects"
          placeholder="Search saved tools..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0, display: "flex", color: "inherit", opacity: 0.7 }}
          >
            <CloseGlyph className="w-4 h-4" />
          </button>
        )}
      </div>

      {error && (
        <div className="alert-box" style={{ marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="dash-grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className="dash-skeleton" style={{ height: "190px" }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="dash-empty">
          <h3>{query ? `No saved tools match "${query}"` : "No saved projects yet"}</h3>
          <p>
            {query
              ? "Try a different keyword or clear your search filter."
              : "Bookmark tools from Finds or any project page to keep them handy here."}
          </p>
          {query ? (
            <button type="button" className="btn btn-glass" onClick={() => setQuery("")}>
              Clear search
            </button>
          ) : (
            <Link className="btn btn-primary" href="/discover">
              Browse Finds →
            </Link>
          )}
        </div>
      ) : (
        <div className="project-grid">
          {items.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
