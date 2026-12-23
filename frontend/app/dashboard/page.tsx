"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SectionRow } from "@/components/discovery/SectionRow";
import { useAuth } from "@/components/layout/AuthProvider";
import { CloseGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import type { SubmissionItem, TrendingResponse } from "@/types/discovery";

export default function DashboardOverviewPage() {
  const { session } = useAuth();
  const [showWelcome, setShowWelcome] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trending, setTrending] = useState<TrendingResponse | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [stats, setStats] = useState({
    savedCount: 0,
    collectionsCount: 0,
    ideasCount: 0,
    diagramsCount: 0,
    submissionsCount: 0,
  });

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("orbit_discovery_show_welcome") === "1") {
        setShowWelcome(true);
      }
    } catch {}
    let active = true;
    Promise.all([
      discoveryApi.me().then((res) => active && setStats(res.stats)),
      discoveryApi.listMySubmissions().then((res) => active && setSubmissions(res.items.slice(0, 5))),
      discoveryApi.trending().then((res) => active && setTrending(res)),
    ])
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load workspace data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function dismissWelcome() {
    setShowWelcome(false);
    try {
      window.sessionStorage.removeItem("orbit_discovery_show_welcome");
    } catch {}
  }

  return (
    <div>
      {showWelcome && (
        <div
          className="dash-card"
          style={{
            padding: "14px 18px",
            marginBottom: "18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <span style={{ fontSize: "13px" }}>
            Welcome to your Orbit Finds workspace! Ready to{" "}
            <Link href="/dashboard/submit" style={{ color: "#ff4f38", fontWeight: 700 }}>
              submit a project
            </Link>{" "}
            or organize your saved tools?
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ height: "28px", width: "28px", padding: 0, flexShrink: 0 }}
            onClick={dismissWelcome}
            aria-label="Dismiss welcome banner"
          >
            <CloseGlyph className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="dash-header">
        <div>
          <span className="eyebrow">PERSONAL WORKSPACE</span>
          <h1>Welcome back{session?.name ? `, ${session.name}` : ""}.</h1>
          <p className="dash-sub">
            Organize saved tools, build stacks, sketch architecture diagrams, and track submissions.
          </p>
        </div>
        <Link className="btn btn-primary" href="/dashboard/submit">
          + Submit project
        </Link>
      </div>

      {error && (
        <div className="alert-box" style={{ marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="dash-stats-grid">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="dash-skeleton" />
          ))}
        </div>
      ) : (
        <div className="dash-stats-grid">
          <Link href="/dashboard/saved" className="dash-stat-card">
            <span className="eyebrow">Saved</span>
            <strong>{stats.savedCount}</strong>
          </Link>
          <Link href="/dashboard/collections" className="dash-stat-card">
            <span className="eyebrow">Collections</span>
            <strong>{stats.collectionsCount}</strong>
          </Link>
          <Link href="/dashboard/ideas" className="dash-stat-card">
            <span className="eyebrow">Ideas</span>
            <strong>{stats.ideasCount}</strong>
          </Link>
          <Link href="/dashboard/diagrams" className="dash-stat-card">
            <span className="eyebrow">Diagrams</span>
            <strong>{stats.diagramsCount}</strong>
          </Link>
          <Link href="/dashboard/submissions" className="dash-stat-card">
            <span className="eyebrow">Submissions</span>
            <strong>{stats.submissionsCount}</strong>
          </Link>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: "14px", marginBottom: "24px" }}>
        <section className="dash-card">
          <span className="eyebrow">QUICK ACTIONS</span>
          <h2 style={{ margin: "6px 0 12px", fontSize: "17px" }}>Keep building</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <Link className="btn btn-primary" href="/discover">
              Explore Finds →
            </Link>
            <Link className="btn btn-glass" href="/dashboard/collections">
              Collections
            </Link>
            <Link className="btn btn-glass" href="/dashboard/diagrams">
              Diagram studio
            </Link>
          </div>
        </section>

        <section className="dash-card">
          <span className="eyebrow">ACCOUNT</span>
          <h2 style={{ margin: "6px 0 6px", fontSize: "17px" }}>Your Orbit member profile</h2>
          <p className="dash-sub" style={{ marginBottom: "14px" }}>
            Signed in as <strong>{session?.email || session?.sub}</strong>. Manage preferences, connected
            providers, and active sessions.
          </p>
          <Link className="btn btn-glass" href="/dashboard/settings">
            Open settings →
          </Link>
        </section>
      </div>

      <section className="dash-card" style={{ marginBottom: "26px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "12px", flexWrap: "wrap" }}>
          <div>
            <span className="eyebrow">SUBMISSIONS</span>
            <h2 style={{ margin: "4px 0 0", fontSize: "17px" }}>Your project requests</h2>
          </div>
          <Link className="details-link" href="/dashboard/submissions">
            All submissions →
          </Link>
        </div>
        {submissions.length === 0 ? (
          <p className="dash-sub">
            No projects submitted yet.{" "}
            <Link href="/dashboard/submit" style={{ color: "#ff4f38", fontWeight: 700 }}>
              Submit your first project →
            </Link>
          </p>
        ) : (
          <div style={{ display: "grid", gap: "8px" }}>
            {submissions.map((sub) => (
              <div
                key={sub._id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong>{sub.projectName}</strong>{" "}
                  <span style={{ fontSize: "12px", color: "var(--text-2)" }}>· {sub.category}</span>
                  {sub.reviewerNotes && (
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "2px" }}>
                      Note: {sub.reviewerNotes}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span
                    className={`badge ${
                      sub.status === "approved"
                        ? "badge-success"
                        : sub.status === "rejected"
                          ? "badge-rejected"
                          : "badge-warning"
                    }`}
                  >
                    {sub.status === "approved" ? "Approved & live" : sub.status.replace(/_/g, " ")}
                  </span>
                  <Link className="details-link" href={`/dashboard/submissions/${sub._id}`}>
                    Track →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {trending?.dailyHot && trending.dailyHot.length > 0 && (
        <div style={{ marginBottom: "28px" }}>
          <SectionRow
            title="Trending in your feed"
            subtitle="Daily verified highlights ready to save or drop into a collection."
            items={trending.dailyHot.slice(0, 6)}
            featured
          />
        </div>
      )}

      {trending?.newThisWeek && trending.newThisWeek.length > 0 && (
        <section>
          <h2 style={{ fontSize: "16px", fontWeight: 700, margin: "0 0 10px" }}>New this week</h2>
          <div className="week-list dash-card" style={{ padding: "8px", marginBottom: 0 }}>
            {trending.newThisWeek.slice(0, 4).map((proj) => (
              <Link key={proj.slug} href={`/project/${proj.slug}`} className="week-row">
                <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                  <span className="week-bullet">{proj.mark}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "13.5px", color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {proj.name} — <span style={{ fontWeight: 400, color: "var(--text-2)" }}>{proj.shortDescription}</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "2px" }}>
                      {proj.category} · {proj.licence} · {proj.pricing} ↗
                    </div>
                  </div>
                </div>
                <span className="badge badge-success" style={{ flexShrink: 0 }}>Verified</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
