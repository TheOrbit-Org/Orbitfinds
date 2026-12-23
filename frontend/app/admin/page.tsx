"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState<Record<string, number>>({});
  const [recentAudit, setRecentAudit] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    discoveryApi
      .adminOverview()
      .then((res) => {
        setMetrics(res.metrics);
        setRecentAudit(res.recentAudit);
      })
      .catch(() => {});
  }, []);

  return (
    <div>
      <span className="eyebrow">ADMINISTRATION OVERVIEW</span>
      <h1 style={{ margin: "8px 0 6px", fontSize: "28px" }}>Orbit Finds Operations</h1>

      <div className="stat-grid">
        <Link href="/admin/projects" className="stat-card">
          <small>Published &amp; catalog projects</small>
          <strong>{metrics.projectCount ?? 0}</strong>
        </Link>
        <Link href="/admin/review" className="stat-card">
          <small>Project submissions queue</small>
          <strong>{metrics.pendingSubmissions ?? 0}</strong>
        </Link>
        <Link href="/admin/review?tab=reports" className="stat-card">
          <small>Open reports &amp; contact requests</small>
          <strong>{metrics.openReports ?? 0}</strong>
        </Link>
        <Link href="/admin/review?tab=candidates" className="stat-card">
          <small>Crawler candidates waiting review</small>
          <strong>{metrics.pendingCandidates ?? 0}</strong>
        </Link>
        <Link href="/admin/sources" className="stat-card">
          <small>Raw discovery queue</small>
          <strong>{metrics.pendingDiscovery ?? 0}</strong>
        </Link>
        <Link href="/admin/users" className="stat-card">
          <small>Registered profiles</small>
          <strong>{metrics.userCount ?? 0}</strong>
        </Link>
      </div>

      <section className="detail-panel">
        <span className="eyebrow">RECENT ADMIN AUDIT EVENTS</span>
        <div className="data-table-wrap" style={{ marginTop: "12px" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Target</th>
                <th>Actor</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {recentAudit.map((log, i) => (
                <tr key={i}>
                  <td><strong>{String(log.action)}</strong></td>
                  <td>{String(log.targetType)} · {String(log.targetId)}</td>
                  <td>{String(log.actorEmail || log.actorSub)}</td>
                  <td>{new Date(String(log.createdAt)).toLocaleString()}</td>
                </tr>
              ))}
              {recentAudit.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ color: "#888992" }}>No administrative audit events recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
