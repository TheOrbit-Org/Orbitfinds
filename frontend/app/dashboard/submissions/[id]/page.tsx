"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { SubmissionItem } from "@/types/discovery";

const STAGE_ORDER = ["submitted", "under_review", "additional_info_required", "approved"] as const;

export default function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useAuth();
  const [submission, setSubmission] = useState<SubmissionItem | null>(null);
  const [reviews, setReviews] = useState<Array<{ decision: string; notes: string; createdAt: string }>>([]);

  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSubmission = useCallback(async () => {
    if (!id) return;
    const res = await discoveryApi.getSubmission(id);
    setSubmission(res.submission);
    setReviews(res.reviews);
    setShortDescription(res.submission.shortDescription || "");
    setFullDescription(res.submission.fullDescription || "");
    setRepositoryUrl(res.submission.repositoryUrl || "");
    setWebsiteUrl(res.submission.websiteUrl || "");
  }, [id]);

  useEffect(() => {
    void loadSubmission().catch(() => {});
  }, [loadSubmission]);

  async function handleResubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!submission) return;
    setSaving(true);
    try {
      await discoveryApi.updateSubmission(submission._id, {
        shortDescription,
        fullDescription,
        repositoryUrl,
        websiteUrl,
      });
      notify("Submission updated and returned to the review queue.", "success");
      await loadSubmission();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update submission.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (!submission) {
    return <p style={{ color: "var(--text-2)" }}>Loading submission details...</p>;
  }

  const canEdit = submission.status === "submitted" || submission.status === "additional_info_required";
  const currentStageIdx = STAGE_ORDER.indexOf(submission.status as (typeof STAGE_ORDER)[number]);

  return (
    <div>
      <Link className="back-link" href="/dashboard/submissions">
        ← Back to submissions
      </Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", margin: "12px 0 18px" }}>
        <h1 style={{ margin: 0, fontSize: "28px" }}>{submission.projectName}</h1>
        <span
          className={`badge ${
            submission.status === "approved"
              ? "badge-success"
              : submission.status === "rejected"
                ? "badge-rejected"
                : "badge-warning"
          }`}
        >
          {submission.status === "approved" ? "Approved & live" : submission.status.replace(/_/g, " ")}
        </span>
      </div>

      <section className="glass" style={{ padding: "22px", borderRadius: "14px", marginBottom: "14px" }}>
        <span className="eyebrow">APPROVAL TIMELINE</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "12px" }}>
          {STAGE_ORDER.map((st, idx) => {
            const isCurrent = submission.status === st;
            const isDone = submission.status !== "rejected" && currentStageIdx > idx;
            return (
              <span key={st} className={`badge ${isCurrent || isDone ? "badge-success" : ""}`}>
                {st.replace(/_/g, " ")}
              </span>
            );
          })}
          {submission.status === "rejected" && <span className="badge badge-rejected">rejected</span>}
        </div>
        <p style={{ marginTop: "14px", fontWeight: 600 }}>{submission.shortDescription}</p>
        <p style={{ whiteSpace: "pre-line", color: "var(--text-2)" }}>{submission.fullDescription}</p>
        {submission.publishedProjectSlug && (
          <Link className="btn btn-primary" href={`/project/${submission.publishedProjectSlug}`} style={{ marginTop: "12px" }}>
            View published listing →
          </Link>
        )}
      </section>

      {canEdit && (
        <section className="glass" style={{ padding: "22px", borderRadius: "14px", marginBottom: "14px" }}>
          <span className="eyebrow">UPDATE OR ADD DETAILS</span>
          <h2 style={{ margin: "6px 0 12px", fontSize: "17px" }}>
            {submission.status === "additional_info_required" ? "Reviewer asked for updates — edit & resubmit" : "Edit pending submission"}
          </h2>
          <form onSubmit={handleResubmit} style={{ display: "grid", gap: "10px" }}>
            <input
              className="input-field"
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Short description"
              required
            />
            <textarea
              className="textarea-field"
              rows={4}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="Full description"
              required
            />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              <input
                className="input-field"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="Official website URL (https://...)"
              />
              <input
                className="input-field"
                value={repositoryUrl}
                onChange={(e) => setRepositoryUrl(e.target.value)}
                placeholder="Repository URL (https://...)"
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save & update request"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="detail-panel">
        <span className="eyebrow">REVIEWER FEEDBACK</span>
        {submission.reviewerNotes ? (
          <p>{submission.reviewerNotes}</p>
        ) : (
          <p style={{ color: "var(--text-2)" }}>
            Pending verification. Target turnaround is 3–5 business days, subject to operational capacity.
          </p>
        )}
        {reviews.map((r, idx) => (
          <div key={idx} style={{ padding: "8px 0", borderTop: "1px solid var(--border)", fontSize: "11px" }}>
            <strong>{r.decision.replace(/_/g, " ")}</strong> · {new Date(r.createdAt).toLocaleString()}
            {r.notes && <p style={{ margin: "4px 0 0" }}>{r.notes}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
