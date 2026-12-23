"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";
import type { SubmissionItem } from "@/types/discovery";

export default function MySubmissionsPage() {
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    discoveryApi
      .listMySubmissions()
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load submissions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="dash-header">
        <div>
          <span className="eyebrow">MODERATION TRACKER</span>
          <h1>
            My submissions{" "}
            {!loading && <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>{items.length}</span>}
          </h1>
          <p className="dash-sub">Target review turnaround: 3–5 business days, subject to capacity.</p>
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
        <div className="dash-skeleton" style={{ height: "160px" }} />
      ) : items.length === 0 ? (
        <div className="dash-empty">
          <h3>No submissions yet</h3>
          <p>Share an open-source tool, API, or service for Orbit Finds verification and review.</p>
          <Link className="btn btn-primary" href="/dashboard/submit">
            Submit a project →
          </Link>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Category</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {items.map((sub) => (
                <tr key={sub._id}>
                  <td>
                    <strong>{sub.projectName}</strong>
                  </td>
                  <td>{sub.category}</td>
                  <td>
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
                  </td>
                  <td>{new Date(sub.createdAt).toLocaleDateString()}</td>
                  <td>
                    <Link className="details-link" href={`/dashboard/submissions/${sub._id}`}>
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
