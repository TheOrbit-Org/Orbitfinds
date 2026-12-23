"use client";

import { useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";
import type { Project } from "@/types/discovery";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<{
    topProjects: Array<{ slug: string; name: string; category: string; metrics: Project["metrics"] }>;
    topSearches: Array<{ _id: string; count: number; avgResults: number }>;
    eventsByType: Array<{ _id: string; count: number }>;
  } | null>(null);

  useEffect(() => {
    discoveryApi.adminAnalytics().then(setData).catch(() => {});
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div>
        <span className="eyebrow">RANKING &amp; SEARCH TELEMETRY</span>
        <h1 style={{ margin: "8px 0 4px", fontSize: "26px" }}>Discovery analytics</h1>
      </div>

      <div className="stat-grid">
        {(data?.eventsByType || []).map((ev) => (
          <div key={ev._id} className="stat-card">
            <small>{ev._id.replace(/_/g, " ")}</small>
            <strong>{ev.count}</strong>
          </div>
        ))}
      </div>

      <section className="detail-panel">
        <span className="eyebrow">TOP RANKED PROJECTS</span>
        <div className="data-table-wrap" style={{ marginTop: "10px" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Daily Score</th>
                <th>Views</th>
                <th>Saves</th>
                <th>Outbound</th>
                <th>Data Quality</th>
              </tr>
            </thead>
            <tbody>
              {(data?.topProjects || []).map((p) => (
                <tr key={p.slug}>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.metrics.trendScoreDaily.toFixed(1)}</td>
                  <td>{p.metrics.views}</td>
                  <td>{p.metrics.saves}</td>
                  <td>{p.metrics.outboundClicks}</td>
                  <td>{p.metrics.dataQualityScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="detail-panel">
        <span className="eyebrow">TOP SEARCH QUERIES</span>
        <div className="data-table-wrap" style={{ marginTop: "10px" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Normalized Query</th>
                <th>Count</th>
                <th>Avg Results</th>
              </tr>
            </thead>
            <tbody>
              {(data?.topSearches || []).map((s) => (
                <tr key={s._id}>
                  <td><strong>{s._id}</strong></td>
                  <td>{s.count}</td>
                  <td>{s.avgResults.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
