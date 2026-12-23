"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { ProjectCard } from "@/components/discovery/ProjectCard";
import { HeroDoodles } from "@/components/marketing/HeroDoodles";
import { TechCityscapeDoodle } from "@/components/marketing/TechCityscapeDoodle";
import { useLocalEnvironment } from "@/hooks/useLocalEnvironment";
import { discoveryApi } from "@/lib/api";
import type { CategoryItem, Project, TrendingResponse } from "@/types/discovery";

function getDailyRotationSeed(): number {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return y * 10000 + m * 100 + d;
}

function getDailyPicks(trending: TrendingResponse | null, count = 4): Project[] {
  if (!trending) return [];
  const poolMap = new Map<string, Project>();
  for (const list of [
    trending.newThisWeek ?? [],
    trending.risingProjects ?? [],
    trending.dailyHot ?? [],
    trending.weeklyHighlights ?? [],
    trending.editorsPicks ?? [],
  ]) {
    for (const item of list) {
      if (item?.slug && !poolMap.has(item.slug)) {
        poolMap.set(item.slug, item);
      }
    }
  }
  const pool = [...poolMap.values()];
  if (pool.length <= count) return pool;

  const seed = getDailyRotationSeed();
  const offset = (seed * 7) % pool.length;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];

  // Pick up to `count` projects preferring distinct categories so every day feels varied
  const picked: Project[] = [];
  const usedCats = new Set<string>();
  for (const item of rotated) {
    if (picked.length >= count) break;
    const cat = (item.category || "").toLowerCase();
    if (!usedCats.has(cat)) {
      picked.push(item);
      usedCats.add(cat);
    }
  }
  for (const item of rotated) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.slug === item.slug)) {
      picked.push(item);
    }
  }
  return picked;
}

export function LandingPage() {
  const router = useRouter();
  const env = useLocalEnvironment();
  const [query, setQuery] = useState("");
  const [trending, setTrending] = useState<TrendingResponse | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [totalProjects, setTotalProjects] = useState<number | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    Promise.all([
      discoveryApi.trending(),
      discoveryApi.categories(),
      discoveryApi.search({ limit: 1, page: 1 }),
    ])
      .then(([feed, categoryResponse, projectPage]) => {
        setTrending(feed);
        setCategories(categoryResponse.categories.slice(0, 6));
        setTotalProjects(typeof projectPage.total === "number" ? projectPage.total : null);
        setOnline(true);
      })
      .catch(() => setOnline(false));
  }, []);

  const projects = getDailyPicks(trending, 4);
  const dailyLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date());

  return (
    <div
      className="orbit-home ft-paper-page"
      data-day-phase={env.dayPhase}
      data-weather={env.weather.condition}
    >
      <MarketingNavbar />
      <main>
        <section className="orbit-hero ft-hero-stage">
          {(env.weather.condition === "rain" || env.weather.condition === "storm") && (
            <div className="hero-rain-overlay" aria-hidden="true" />
          )}
          <HeroDoodles />
          <div className="orbit-hero-copy">
            <div className="orbit-kicker"><i /> SOFTWARE, WITH A HUMAN TOUCH</div>
            <h1>Discover tools<br />that <em>fit you.</em></h1>
            <p>Search open-source software, useful APIs, and local AI tools by what you need—not just what’s popular.</p>
            <form className="orbit-search" onSubmit={(event) => { event.preventDefault(); router.push(`/discover${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`); }}>
              <span aria-hidden="true">⌕</span>
              <input aria-label="Search software" placeholder="Describe the tool you need…" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button type="submit">Explore <span>↗</span></button>
            </form>
            <div className="orbit-suggestions"><span>POPULAR</span>{["Local AI", "Analytics", "Free APIs"].map((item) => <Link key={item} href={`/discover?q=${encodeURIComponent(item)}`}>{item}</Link>)}</div>
            <div className="orbit-live"><span className={online ? "online" : online === false ? "offline" : "pending"} />{online ? `${totalProjects ? `${totalProjects}+` : "475+"} REPOS & TOOLS · GROWING DAILY · ALL IN ONE PLACE` : online === false ? "CATALOG CURRENTLY UNAVAILABLE" : "475+ REPOS & TOOLS · GROWING DAILY · ALL IN ONE PLACE"}</div>
          </div>
          <TechCityscapeDoodle />
        </section>

        <section className="orbit-section" id="products">
          <div className="orbit-section-heading"><div><div className="orbit-kicker">DAILY PICKS · {dailyLabel.toUpperCase()}</div><h2>Useful things, <em>found.</em></h2></div><Link className="orbit-text-link" href="/discover">Explore all tools <span>↗</span></Link></div>
          {projects.length ? <div className="project-grid orbit-discovery-grid">{projects.map((project, index) => <div className={`home-discovery-item home-discovery-item-${index + 1}`} key={project.slug}><ProjectCard project={project} featured={index === 0} /></div>)}</div> : <Link className="orbit-empty-card glass" href="/discover"><span>START EXPLORING ↗</span><strong>Find a tool for your next idea.</strong><small>Search open-source projects, local AI, and useful APIs.</small></Link>}
        </section>

        <section className="orbit-section orbit-categories" id="categories"><div className="orbit-section-heading"><div><div className="orbit-kicker">FOLLOW YOUR CURIOSITY</div><h2>Start with a <em>category.</em></h2></div></div><div className="orbit-category-grid">{categories.length ? categories.map((category, index) => <Link key={category.slug} href={`/discover?category=${encodeURIComponent(category.name)}`}><span>0{index + 1}</span><strong>{category.name}</strong><i>↗</i></Link>) : ["Developer tools", "Artificial intelligence", "Data & analytics", "Productivity", "Infrastructure", "Public APIs"].map((category, index) => <Link key={category} href={`/discover?category=${encodeURIComponent(category)}`}><span>0{index + 1}</span><strong>{category}</strong><i>↗</i></Link>)}</div></section>

        <section className="orbit-manifesto" id="how-it-works"><span className="orbit-kicker">A LITTLE MORE SIGNAL</span><p>Good software should be easier to find.<br /><em>And easier to trust.</em></p><Link href="/verification" className="orbit-text-link">How verification works <span>↗</span></Link></section>
      </main>
      <MarketingFooter />
    </div>
  );
}
