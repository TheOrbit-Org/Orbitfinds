"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { SubmissionItem } from "@/types/discovery";

type QueueTab = "submissions" | "reports" | "candidates";
type SubFilter = "all" | "pending" | "approved" | "rejected";

interface AdminReportRow {
  id: string;
  projectSlug?: string;
  kind: string;
  email?: string;
  subject: string;
  message: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}

interface AdminCandidateRow {
  id: string;
  provider?: string;
  normalized?: {
    name?: string;
    shortDescription?: string;
    repositoryUrl?: string | null;
    websiteUrl?: string | null;
    category?: string;
    licence?: string;
    stars?: number;
  };
  name?: string;
  shortDescription?: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  category?: string;
  status: string;
  confidenceScore?: number;
  rejectionReason?: string;
  updatedAt?: string;
}

export default function AdminSubmissionReviewPage() {
  const { notify } = useAuth();
  const [tab, setTab] = useState<QueueTab>("submissions");
  const [subFilter, setSubFilter] = useState<SubFilter>("all");
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [candidates, setCandidates] = useState<AdminCandidateRow[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [subRes, repRes, candRes] = await Promise.all([
      discoveryApi.adminSubmissions(),
      discoveryApi.adminReports(),
      discoveryApi.adminCandidates(),
    ]);
    setSubmissions(subRes.items);
    setReports(repRes.items as unknown as AdminReportRow[]);
    setCandidates(candRes.candidates as unknown as AdminCandidateRow[]);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlTab = new URLSearchParams(window.location.search).get("tab");
      if (urlTab === "reports" || urlTab === "candidates" || urlTab === "submissions") {
        setTab(urlTab);
      }
    }
    void loadAll().catch(() => {});
  }, [loadAll]);

  async function reviewSubmission(id: string, status: string) {
    setBusyId(id);
    try {
      await discoveryApi.adminReviewSubmission(id, { status, notes: notesById[id] || "" });
      notify(`Submission marked ${status.replace(/_/g, " ")}.`, "success");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to review submission.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function updateReport(id: string, status: "open" | "resolved" | "dismissed") {
    setBusyId(id);
    try {
      await discoveryApi.adminUpdateReport(id, status);
      notify(`Request marked ${status}.`, "success");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update report.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCandidateAction(id: string, action: "approve" | "reverify" | "reject") {
    setBusyId(id);
    try {
      if (action === "approve") {
        await discoveryApi.adminApproveCandidate(id);
        notify("Candidate approved and published to catalog.", "success");
      } else if (action === "reverify") {
        await discoveryApi.adminReverifyCandidate(id);
        notify("Verification pipeline re-run completed.", "info");
      } else {
        await discoveryApi.adminRejectCandidate(id, notesById[id] || "Rejected during admin review.");
        notify("Candidate rejected.", "info");
      }
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Candidate action failed.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const filteredSubmissions = useMemo(() => {
    if (subFilter === "all") return submissions;
    if (subFilter === "pending") {
      return submissions.filter((s) =>
        ["submitted", "under_review", "additional_info_required"].includes(s.status)
      );
    }
    return submissions.filter((s) => s.status === subFilter);
  }, [submissions, subFilter]);

  const pendingSubCount = submissions.filter((s) => s.status !== "approved" && s.status !== "rejected").length;
  const openReportCount = reports.filter((r) => r.status === "open").length;
  const waitingCandidateCount = candidates.filter((c) => c.status !== "VERIFIED" && c.status !== "REJECTED").length;

  return (
    <div>
      <span className="eyebrow">UNIFIED REQUESTS &amp; MODERATION QUEUE</span>
      <h1 style={{ margin: "8px 0 14px", fontSize: "26px" }}>Incoming requests &amp; review</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}>
        <button type="button" className={`chip ${tab === "submissions" ? "is-active" : ""}`} onClick={() => setTab("submissions")}>
          Project Submissions ({submissions.length} · {pendingSubCount} pending)
        </button>
        <button type="button" className={`chip ${tab === "reports" ? "is-active" : ""}`} onClick={() => setTab("reports")}>
          Reports &amp; Contact ({reports.length} · {openReportCount} open)
        </button>
        <button type="button" className={`chip ${tab === "candidates" ? "is-active" : ""}`} onClick={() => setTab("candidates")}>
          Crawler Candidates ({candidates.length} · {waitingCandidateCount} waiting)
        </button>
      </div>

      {tab === "submissions" && (
        <div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
            {(["all", "pending", "approved", "rejected"] as SubFilter[]).map((f) => (
              <button key={f} type="button" className={`chip ${subFilter === f ? "is-active" : ""}`} onClick={() => setSubFilter(f)}>
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          <div style={{ display: "grid", gap: "12px" }}>
            {filteredSubmissions.map((sub) => (
              <article key={sub._id} className="detail-panel glass" style={{ padding: "18px", borderRadius: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <div>
                    <strong style={{ fontSize: "15px" }}>{sub.projectName}</strong> ·{" "}
                    <span style={{ color: "var(--text-2)", fontSize: "12px" }}>{sub.category} · {sub.licence} · {sub.pricing}</span>
                  </div>
                  <span className={`badge ${sub.status === "approved" ? "badge-success" : sub.status === "rejected" ? "badge-rejected" : "badge-warning"}`}>
                    {sub.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p style={{ margin: "8px 0" }}>{sub.shortDescription}</p>
                <div style={{ fontSize: "11px", color: "var(--text-2)", marginBottom: "10px" }}>
                  Submitted by {sub.userEmail || sub.userId} · {new Date(sub.createdAt).toLocaleString()} · Website: {sub.websiteUrl || "—"} · Repo: {sub.repositoryUrl || "—"}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <input
                    aria-label={`Reviewer notes for ${sub.projectName}`}
                    className="input-field"
                    style={{ flex: 1, minWidth: "220px", padding: "7px 10px" }}
                    placeholder="Reviewer feedback / notes..."
                    value={notesById[sub._id] ?? sub.reviewerNotes ?? ""}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [sub._id]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-primary" disabled={busyId === sub._id} onClick={() => void reviewSubmission(sub._id, "approved")}>
                    Approve &amp; publish
                  </button>
                  <button type="button" className="btn btn-glass" disabled={busyId === sub._id} onClick={() => void reviewSubmission(sub._id, "under_review")}>
                    Mark under review
                  </button>
                  <button type="button" className="btn btn-glass" disabled={busyId === sub._id} onClick={() => void reviewSubmission(sub._id, "additional_info_required")}>
                    Request info
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={busyId === sub._id} onClick={() => void reviewSubmission(sub._id, "rejected")}>
                    Reject
                  </button>
                </div>
              </article>
            ))}
            {filteredSubmissions.length === 0 && (
              <div className="empty-results glass" style={{ padding: "24px", borderRadius: "12px" }}>
                <h3>No matching submissions</h3>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div style={{ display: "grid", gap: "12px" }}>
          {reports.map((rep) => (
            <article key={rep.id} className="detail-panel glass" style={{ padding: "18px", borderRadius: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <div>
                  <strong style={{ fontSize: "15px" }}>{rep.subject}</strong> ·{" "}
                  <span style={{ color: "var(--text-2)", fontSize: "12px" }}>{rep.kind.replace(/_/g, " ")}</span>
                </div>
                <span className={`badge ${rep.status === "resolved" ? "badge-success" : rep.status === "open" ? "badge-warning" : ""}`}>
                  {rep.status}
                </span>
              </div>
              <p style={{ margin: "8px 0", whiteSpace: "pre-line" }}>{rep.message}</p>
              <div style={{ fontSize: "11px", color: "var(--text-2)", marginBottom: "10px" }}>
                From: {rep.email || "Anonymous"} · Project: {rep.projectSlug || "General"} · {new Date(rep.createdAt).toLocaleString()}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary" disabled={busyId === rep.id} onClick={() => void updateReport(rep.id, "resolved")}>
                  Mark resolved
                </button>
                <button type="button" className="btn btn-glass" disabled={busyId === rep.id} onClick={() => void updateReport(rep.id, "dismissed")}>
                  Dismiss
                </button>
                {rep.status !== "open" && (
                  <button type="button" className="btn btn-ghost" disabled={busyId === rep.id} onClick={() => void updateReport(rep.id, "open")}>
                    Reopen
                  </button>
                )}
              </div>
            </article>
          ))}
          {reports.length === 0 && (
            <div className="empty-results glass" style={{ padding: "24px", borderRadius: "12px" }}>
              <h3>No reports or contact requests received yet</h3>
            </div>
          )}
        </div>
      )}

      {tab === "candidates" && (
        <div style={{ display: "grid", gap: "12px" }}>
          {candidates.map((cand) => {
            const cName = cand.normalized?.name || cand.name || cand.id;
            const cCategory = cand.normalized?.category || cand.category || "Uncategorized";
            const cDesc = cand.normalized?.shortDescription || cand.shortDescription;
            const cWeb = cand.normalized?.websiteUrl || cand.websiteUrl;
            const cRepo = cand.normalized?.repositoryUrl || cand.repositoryUrl;
            return (
              <article key={cand.id} className="detail-panel glass" style={{ padding: "18px", borderRadius: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <div>
                    <strong style={{ fontSize: "15px" }}>{cName}</strong> ·{" "}
                    <span style={{ color: "var(--text-2)", fontSize: "12px" }}>
                      {cCategory} {cand.provider ? `· ${cand.provider}` : ""}{" "}
                      {typeof cand.confidenceScore === "number" ? `· Confidence ${(cand.confidenceScore * 100).toFixed(0)}%` : ""}
                    </span>
                  </div>
                  <span className={`badge ${cand.status === "VERIFIED" ? "badge-success" : cand.status === "REJECTED" ? "badge-rejected" : "badge-warning"}`}>
                    {cand.status.replace(/_/g, " ")}
                  </span>
                </div>
                {cDesc && <p style={{ margin: "8px 0" }}>{cDesc}</p>}
                <div style={{ fontSize: "11px", color: "var(--text-2)", marginBottom: "10px" }}>
                  Website: {cWeb || "—"} · Repo: {cRepo || "—"}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <input
                    className="input-field"
                    style={{ flex: 1, minWidth: "200px", padding: "7px 10px" }}
                    placeholder="Optional rejection reason..."
                    value={notesById[cand.id] ?? cand.rejectionReason ?? ""}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [cand.id]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-primary" disabled={busyId === cand.id} onClick={() => void handleCandidateAction(cand.id, "approve")}>
                    Approve &amp; publish
                  </button>
                  <button type="button" className="btn btn-glass" disabled={busyId === cand.id} onClick={() => void handleCandidateAction(cand.id, "reverify")}>
                    Re-run verification
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={busyId === cand.id} onClick={() => void handleCandidateAction(cand.id, "reject")}>
                    Reject
                  </button>
                </div>
              </article>
            );
          })}
          {candidates.length === 0 && (
            <div className="empty-results glass" style={{ padding: "24px", borderRadius: "12px" }}>
              <h3>No discovery candidates waiting</h3>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
