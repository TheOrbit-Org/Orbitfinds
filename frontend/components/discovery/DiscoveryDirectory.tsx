"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ProjectCard } from "@/components/discovery/ProjectCard";
import { CloseGlyph, FilterGlyph, GridGlyph, ListGlyph, SearchGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import { PILL_SPRING } from "@/lib/motion";
import type { CategoryItem, ExternalSearchResult, Project, TrendingResponse } from "@/types/discovery";

const TABS = [
  { id: "for_you", label: "For you" },
  { id: "daily", label: "Daily Hot" },
  { id: "weekly", label: "Weekly Highlights" },
  { id: "monthly", label: "Monthly Popular" },
  { id: "rising", label: "Rising" },
  { id: "editors", label: "Editor's Picks" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function DiscoveryDirectory({ compactHero = false }: { compactHero?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "All tools");
  const [activeTab, setActiveTab] = useState<TabId>((searchParams.get("tab") as TabId) || "for_you");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [showFilters, setShowFilters] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [liveCrawl, setLiveCrawl] = useState(false);

  const [typeFilter, setTypeFilter] = useState(searchParams.get("type") || "");
  const [technologyFilter, setTechnologyFilter] = useState(searchParams.get("technology") || "");
  const [languageFilter, setLanguageFilter] = useState(searchParams.get("language") || "");
  const [licenceFilter, setLicenceFilter] = useState(searchParams.get("licence") || "");
  const [pricingFilter, setPricingFilter] = useState(searchParams.get("pricing") || "");
  const [hostingFilter, setHostingFilter] = useState(searchParams.get("hosting") || "");
  const [platformFilter, setPlatformFilter] = useState(searchParams.get("platform") || "");
  const [maintenanceFilter, setMaintenanceFilter] = useState(searchParams.get("maintenance") || "");
  const [sourceFilter, setSourceFilter] = useState(searchParams.get("source") || "");
  const [verificationFilter, setVerificationFilter] = useState(searchParams.get("verification") || "");
  const [page, setPage] = useState(Number(searchParams.get("page") || 1));

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [externalResults, setExternalResults] = useState<ExternalSearchResult[]>([]);
  const [trending, setTrending] = useState<TrendingResponse | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [searchMode, setSearchMode] = useState("browse");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const urlQ = searchParams.get("q");
    const urlCat = searchParams.get("category");
    const urlTech = searchParams.get("technology");
    const urlTab = searchParams.get("tab") as TabId | null;
    if (urlQ !== null) setQuery(urlQ);
    if (urlCat !== null) setCategory(urlCat);
    if (urlTech !== null) setTechnologyFilter(urlTech);
    if (urlTab) setActiveTab(urlTab);
  }, [searchParams]);

  const loadInitialMeta = useCallback(async () => {
    try {
      const [catRes, trendRes] = await Promise.all([discoveryApi.categories(), discoveryApi.trending()]);
      setCategories(catRes.categories);
      setTrending(trendRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to Orbit Finds backend.");
    }
  }, []);

  useEffect(() => {
    void loadInitialMeta();
  }, [loadInitialMeta]);

  const hasFacetFilters = Boolean(
    debouncedQuery.trim() ||
      (category && category !== "All tools") ||
      typeFilter ||
      technologyFilter ||
      languageFilter ||
      licenceFilter ||
      pricingFilter ||
      hostingFilter ||
      platformFilter ||
      maintenanceFilter ||
      sourceFilter ||
      verificationFilter
  );

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!hasFacetFilters && activeTab === "editors" && trending?.editorsPicks?.length) {
        setProjects(trending.editorsPicks);
        setTotal(trending.editorsPicks.length);
        setTotalPages(1);
        setExternalResults([]);
        setSearchMode("browse");
        setLoading(false);
        return;
      }

      const sortMap: Record<TabId, string> = {
        for_you: debouncedQuery.trim() ? "relevance" : "quality",
        daily: "daily",
        weekly: "weekly",
        monthly: "monthly",
        rising: "rising",
        editors: "quality",
      };

      const res = await discoveryApi.search({
        q: debouncedQuery.trim() || undefined,
        category: category !== "All tools" ? category : undefined,
        type: typeFilter || undefined,
        technology: technologyFilter || undefined,
        language: languageFilter || undefined,
        licence: licenceFilter || undefined,
        pricing: pricingFilter || undefined,
        hosting: hostingFilter || undefined,
        platform: platformFilter || undefined,
        maintenance: maintenanceFilter || undefined,
        source: sourceFilter || undefined,
        verification: verificationFilter || undefined,
        sort: sortMap[activeTab],
        live: liveCrawl ? "true" : undefined,
        page,
        limit: 12,
      });

      setProjects(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setExternalResults(res.externalResults || []);
      setSearchMode(res.mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load discovery catalog.");
    } finally {
      setLoading(false);
    }
  }, [
    hasFacetFilters,
    activeTab,
    trending,
    debouncedQuery,
    category,
    typeFilter,
    technologyFilter,
    languageFilter,
    licenceFilter,
    pricingFilter,
    hostingFilter,
    platformFilter,
    maintenanceFilter,
    sourceFilter,
    verificationFilter,
    liveCrawl,
    page,
  ]);

  useEffect(() => {
    void fetchResults();
  }, [fetchResults]);

  function clearAllFilters() {
    setQuery("");
    setDebouncedQuery("");
    setCategory("All tools");
    setTypeFilter("");
    setTechnologyFilter("");
    setLanguageFilter("");
    setLicenceFilter("");
    setPricingFilter("");
    setHostingFilter("");
    setPlatformFilter("");
    setMaintenanceFilter("");
    setSourceFilter("");
    setVerificationFilter("");
    setPage(1);
    if (compactHero) router.replace("/discover");
  }

  const visibleCategories = showAllCategories
    ? categories
    : (() => {
        const top = categories.slice(0, 7);
        const gamingCat = categories.find((c) => c.slug === "gaming" || c.name.toLowerCase() === "gaming");
        if (gamingCat && !top.some((c) => c.slug === gamingCat.slug)) {
          return [...top.slice(0, 6), gamingCat];
        }
        return top;
      })();
  const activeFilterCount = [
    typeFilter,
    technologyFilter,
    languageFilter,
    licenceFilter,
    pricingFilter,
    hostingFilter,
    platformFilter,
    maintenanceFilter,
    sourceFilter,
    verificationFilter,
  ].filter(Boolean).length;

  return (
    <main>
      <div className="discover-intro" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "16px", marginBottom: "20px", flexWrap: "wrap" }}>
        <div>
          <span className="eyebrow">ORBIT / SOFTWARE DIRECTORY</span>
          <h1 style={{ margin: "10px 0 8px", fontSize: "clamp(42px, 6vw, 76px)", fontWeight: 750, letterSpacing: "-0.07em", lineHeight: .95 }}>Find your next<br className="discover-title-break" /> favorite <em>tool.</em></h1>
          <p style={{ margin: 0, color: "var(--text-2)", fontSize: "13.5px" }}>
            Open-source software, local AI, and useful APIs. Search by what you need.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <span className="badge">{total} projects</span>
          {searchMode !== "browse" && <span className="badge badge-success">{searchMode}</span>}
        </div>
      </div>

      {/* Prominent Universal Search */}
      <form
        className="search-bar-lg glass-strong discover-search"
        style={{ marginBottom: "14px" }}
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setDebouncedQuery(query);
        }}
      >
        <SearchGlyph className="w-4 h-4 text-[#929292]" />
        <input
          ref={searchInputRef}
          aria-label="Universal project search"
          placeholder="Search tools, natural-language needs, typos ('Kubernets'), or alternatives..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        {query ? (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ height: "28px", width: "28px", padding: 0 }}
            onClick={() => {
              setQuery("");
              setDebouncedQuery("");
              setPage(1);
            }}
            aria-label="Clear search"
          >
            <CloseGlyph className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd style={{ padding: "2px 7px", borderRadius: "5px", border: "1px solid var(--border)", fontFamily: "var(--mono)", fontSize: "10px", color: "var(--text-2)" }}>/</kbd>
        )}
        <button
          type="button"
          className={`chip ${liveCrawl ? "is-active" : ""}`}
          style={{ flexShrink: 0, height: "32px", fontSize: "11.5px" }}
          onClick={() => {
            setLiveCrawl((v) => !v);
            setPage(1);
          }}
          title="Also run live AI GitHub crawl alongside catalog search"
        >
          {liveCrawl ? "● Live Crawl ON" : "Live Crawl"}
        </button>
        <button type="submit" className="btn btn-primary" style={{ height: "34px" }}>
          Search
        </button>
      </form>

      {/* Categories stay visible as a compact directory grid, never a sideways carousel. */}
      <section className="discover-category-block" aria-label="Browse categories">
        <div className="discover-category-heading"><span className="eyebrow">BROWSE BY CATEGORY</span><button type="button" onClick={() => setShowAllCategories((value) => !value)}>{showAllCategories ? "SHOW LESS −" : "ALL CATEGORIES +"}</button></div>
        <div className="discover-category-grid">
          <button type="button" className={category === "All tools" ? "is-active" : ""} onClick={() => { setCategory("All tools"); setPage(1); }}><span>00</span><strong>All software</strong><i>↗</i></button>
          {visibleCategories.map((cat, index) => <button type="button" key={cat.slug} className={category === cat.name ? "is-active" : ""} onClick={() => { setCategory(cat.name); setPage(1); }}><span>{String(index + 1).padStart(2, "0")}</span><strong>{cat.name}</strong><i>↗</i></button>)}
        </div>
      </section>

      {/* Sort Tabs + Filter Toggle */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", paddingBottom: "12px", marginBottom: "16px", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="tablist" aria-label="Sort and trending projects">
          {TABS.map((tab) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setPage(1); }}
              className={`chip ${activeTab === tab.id ? "is-active" : ""}`}
              style={{ position: "relative" }}
            >
              {activeTab === tab.id && <m.span layoutId="discover-tab-pill" transition={PILL_SPRING} />}
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button type="button" className="btn btn-glass" style={{ height: "32px", fontSize: "12px" }} onClick={() => setShowFilters((v) => !v)}>
            <FilterGlyph className="w-3.5 h-3.5" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""} {showFilters ? "−" : "+"}
          </button>
          {hasFacetFilters && (
            <button type="button" className="btn btn-ghost" style={{ height: "32px", fontSize: "12px" }} onClick={clearAllFilters}>
              Reset
            </button>
          )}
          <button type="button" className={`btn ${view === "grid" ? "btn-glass" : "btn-ghost"}`} style={{ height: "32px", width: "32px", padding: 0 }} onClick={() => setView("grid")} aria-label="Grid view">
            <GridGlyph className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={`btn ${view === "list" ? "btn-glass" : "btn-ghost"}`} style={{ height: "32px", width: "32px", padding: 0 }} onClick={() => setView("list")} aria-label="List view">
            <ListGlyph className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="glass" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", padding: "14px", borderRadius: "14px", marginBottom: "18px" }}>
          <div>
            <label className="eyebrow" htmlFor="f-type" style={{ display: "block", marginBottom: "5px" }}>Type</label>
            <select id="f-type" className="select-field" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All types</option>
              {["OSS", "AI", "API", "Tool", "Service", "Extension"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-pricing" style={{ display: "block", marginBottom: "5px" }}>Pricing</label>
            <select id="f-pricing" className="select-field" value={pricingFilter} onChange={(e) => { setPricingFilter(e.target.value); setPage(1); }}>
              <option value="">Any pricing</option>
              {["Free", "Freemium", "Paid"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-hosting" style={{ display: "block", marginBottom: "5px" }}>Hosting</label>
            <select id="f-hosting" className="select-field" value={hostingFilter} onChange={(e) => { setHostingFilter(e.target.value); setPage(1); }}>
              <option value="">Any hosting</option>
              {["Cloud", "Self-hosted", "Local"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-licence" style={{ display: "block", marginBottom: "5px" }}>Licence</label>
            <select id="f-licence" className="select-field" value={licenceFilter} onChange={(e) => { setLicenceFilter(e.target.value); setPage(1); }}>
              <option value="">Any licence</option>
              {["MIT", "Apache", "GPL", "MPL-2.0", "Other"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-platform" style={{ display: "block", marginBottom: "5px" }}>Platform</label>
            <select id="f-platform" className="select-field" value={platformFilter} onChange={(e) => { setPlatformFilter(e.target.value); setPage(1); }}>
              <option value="">Any platform</option>
              {["Web", "Linux", "Windows", "macOS", "Docker", "Android", "iOS"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-tech" style={{ display: "block", marginBottom: "5px" }}>Technology</label>
            <input id="f-tech" className="input-field" placeholder="Rust, Docker..." value={technologyFilter} onChange={(e) => { setTechnologyFilter(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-lang" style={{ display: "block", marginBottom: "5px" }}>Language</label>
            <input id="f-lang" className="input-field" placeholder="Go, Python..." value={languageFilter} onChange={(e) => { setLanguageFilter(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-maint" style={{ display: "block", marginBottom: "5px" }}>Maintenance</label>
            <select id="f-maint" className="select-field" value={maintenanceFilter} onChange={(e) => { setMaintenanceFilter(e.target.value); setPage(1); }}>
              <option value="">Any status</option>
              {["Active", "Recently updated", "Archived"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-source" style={{ display: "block", marginBottom: "5px" }}>Source</label>
            <select id="f-source" className="select-field" value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}>
              <option value="">Any source</option>
              {["GitHub", "GitLab", "Official website"].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="eyebrow" htmlFor="f-verif" style={{ display: "block", marginBottom: "5px" }}>Verification</label>
            <select id="f-verif" className="select-field" value={verificationFilter} onChange={(e) => { setVerificationFilter(e.target.value); setPage(1); }}>
              <option value="">Any verification</option>
              <option value="verified">Fully verified</option>
              <option value="repository_verified">Repository verified</option>
              <option value="website_checked">Website checked</option>
              <option value="licence_checked">Licence checked</option>
            </select>
          </div>
        </div>
      )}

      {error && (
        <div className="glass" style={{ padding: "16px 18px", borderRadius: "14px", borderColor: "rgba(255,92,92,0.35)", marginBottom: "18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <strong style={{ color: "#ffb3b3", display: "block", fontSize: "13px" }}>Discovery backend unavailable</strong>
            <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
              {error} — Start the Fastify API at {process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001"}.
            </span>
          </div>
          <button type="button" className="btn btn-glass" style={{ height: "32px", fontSize: "12px" }} onClick={() => void fetchResults()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="project-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="glass" style={{ height: "258px", borderRadius: "16px", opacity: 0.45 }} />
          ))}
        </div>
      ) : error ? null : projects.length > 0 ? (
        <>
          <div className={`project-grid ${view === "list" ? "project-list" : ""}`}>
            {projects.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </div>

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", marginTop: "24px" }}>
              <button type="button" className="btn btn-glass" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                ← Previous
              </button>
              <span style={{ color: "var(--text-2)", fontSize: "12px" }}>
                Page {page} of {totalPages}
              </span>
              <button type="button" className="btn btn-glass" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Next →
              </button>
            </div>
          )}
        </>
      ) : externalResults.length === 0 ? (
        <div className="glass" style={{ padding: "48px 16px", textAlign: "center", borderRadius: "16px" }}>
          <h3 style={{ margin: "0 0 6px" }}>No tools found for that search.</h3>
          <p style={{ color: "var(--text-2)", margin: "0 0 14px" }}>Try a broader term, clear active filters, or toggle Live Crawl.</p>
          <button type="button" className="btn btn-glass" onClick={clearAllFilters}>Clear search</button>
        </div>
      ) : null}

      {externalResults.length > 0 && (
        <div className="glass" style={{ marginTop: "24px", padding: "20px", borderRadius: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
            <div>
              <span className="eyebrow">AI LIVE DISCOVERY · UNVERIFIED</span>
              <h2 style={{ fontSize: "18px", margin: "4px 0 0" }}>Discovered live outside catalogue</h2>
            </div>
            <span className="badge badge-warning">Unverified external listings</span>
          </div>
          <p style={{ color: "var(--text-2)", fontSize: "12.5px", marginBottom: "14px" }}>
            Fetched live via Discovery connectors and auto-classified by Orbit Intelligence. Verify repository &amp; licence before production use.
          </p>
          <div style={{ display: "grid", gap: "10px" }}>
            {externalResults.map((item) => (
              <div key={item.url} className="glass" style={{ padding: "14px", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" style={{ fontWeight: 650, fontSize: "14px" }}>
                      {item.title} ↗
                    </a>
                    <span className="badge badge-warning">Unverified · {item.source}</span>
                    {item.category && <span className="tag">{item.category}</span>}
                    {item.licence && <span className="tag">{item.licence}</span>}
                    {item.language && <span className="tag">{item.language}</span>}
                    {typeof item.stars === "number" && item.stars > 0 && (
                      <span style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text-2)" }}>★ {item.stars.toLocaleString()}</span>
                    )}
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: "12.5px", color: "var(--text-2)" }}>{item.snippet}</p>
                </div>
                <Link href="/dashboard/submit" className="btn btn-glass" style={{ height: "32px", fontSize: "11.5px", flexShrink: 0 }}>
                  Suggest for review →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
