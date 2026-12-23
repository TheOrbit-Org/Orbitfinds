"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseGlyph, SearchGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import type { SearchSuggestionsResponse } from "@/types/discovery";

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestionsResponse | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 20);
    const handle = setTimeout(() => {
      discoveryApi.suggestions(query).then(setSuggestions).catch(() => {});
    }, 140);
    return () => clearTimeout(handle);
  }, [open, query]);

  if (!open) return null;

  const flatItems: Array<{ label: string; sub?: string; href: string }> = [
    ...(suggestions?.projects || []).map((p) => ({
      label: p.name,
      sub: `${p.category} · ${p.kind}`,
      href: `/project/${p.slug}`,
    })),
    ...(suggestions?.categories || []).map((c) => ({
      label: c.name,
      sub: `Category · ${c.note}`,
      href: `/discover?category=${encodeURIComponent(c.name)}`,
    })),
    ...(suggestions?.technologies || []).map((t) => ({
      label: t.name,
      sub: `Technology · ${t.kind}`,
      href: `/discover?technology=${encodeURIComponent(t.name)}`,
    })),
    ...(suggestions?.suggestedQueries || []).map((sq) => ({
      label: sq,
      sub: "Suggested search",
      href: `/discover?q=${encodeURIComponent(sq)}`,
    })),
  ];

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (flatItems.length ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flatItems[activeIndex] && query.trim() === "") {
        go(flatItems[activeIndex].href);
      } else if (query.trim()) {
        go(`/discover?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  return (
    <div className="search-overlay-backdrop" role="dialog" aria-modal="true" aria-label="Quick search" onClick={onClose}>
      <div className="search-overlay" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="search-overlay-input-row">
          <SearchGlyph />
          <input
            ref={inputRef}
            placeholder="Search tools, natural-language intent, technologies, or alternatives..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
          />
          <button type="button" className="header-cmd" onClick={onClose} aria-label="Close search">
            <CloseGlyph />
            <span>Esc</span>
          </button>
        </div>

        <div className="search-overlay-body">
          {flatItems.length === 0 ? (
            <div style={{ padding: "18px", color: "#85858e", fontSize: "11px" }}>
              Type a project name, category, technology, or intent query like &ldquo;Self-hosted alternatives to Notion&rdquo;.
            </div>
          ) : (
            <>
              {(suggestions?.projects?.length || 0) > 0 && (
                <div className="suggestion-group">
                  <div className="suggestion-group-title">Projects</div>
                  {suggestions!.projects.map((p, idx) => (
                    <button
                      type="button"
                      key={p.slug}
                      className={`suggestion-row ${activeIndex === idx ? "is-active" : ""}`}
                      onClick={() => go(`/project/${p.slug}`)}
                    >
                      <span>
                        <strong>{p.name}</strong> <small>· {p.kind}</small>
                      </span>
                      <small>{p.category} ↗</small>
                    </button>
                  ))}
                </div>
              )}

              {(suggestions?.categories?.length || 0) > 0 && (
                <div className="suggestion-group">
                  <div className="suggestion-group-title">Categories &amp; Technologies</div>
                  {suggestions!.categories.map((c) => (
                    <button
                      type="button"
                      key={c.slug}
                      className="suggestion-row"
                      onClick={() => go(`/discover?category=${encodeURIComponent(c.name)}`)}
                    >
                      <strong>{c.name}</strong>
                      <small>{c.note} →</small>
                    </button>
                  ))}
                  {suggestions!.technologies.slice(0, 4).map((t) => (
                    <button
                      type="button"
                      key={t.slug}
                      className="suggestion-row"
                      onClick={() => go(`/discover?technology=${encodeURIComponent(t.name)}`)}
                    >
                      <strong>{t.name}</strong>
                      <small>{t.kind} →</small>
                    </button>
                  ))}
                </div>
              )}

              {(suggestions?.popularSearches?.length || 0) > 0 && (
                <div className="suggestion-group">
                  <div className="suggestion-group-title">Try searching</div>
                  {suggestions!.popularSearches.map((pq) => (
                    <button
                      type="button"
                      key={pq}
                      className="suggestion-row"
                      onClick={() => go(`/discover?q=${encodeURIComponent(pq)}`)}
                    >
                      <strong>{pq}</strong>
                      <small>Search ↵</small>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
