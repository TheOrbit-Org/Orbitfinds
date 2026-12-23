"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";

type ProviderOption =
  | "github"
  | "gitlab"
  | "codeberg"
  | "awesome_list"
  | "ecosystems"
  | "devshelf"
  | "hackernews"
  | "rss";

export default function AdminSourcesPage() {
  const { notify } = useAuth();
  const [sources, setSources] = useState<Array<Record<string, unknown>>>([]);
  const [candidates, setCandidates] = useState<Array<Record<string, unknown>>>([]);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [statusFilter, setStatusFilter] = useState<string>("NEEDS_MANUAL_REVIEW");
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<ProviderOption>("awesome_list");
  const [queryOrUrl, setQueryOrUrl] = useState("");
  const [defaultCategory, setDefaultCategory] = useState("Self-hosted Software");

  const load = useCallback(async () => {
    const [srcRes, candRes] = await Promise.all([
      discoveryApi.adminSources(),
      discoveryApi.adminCandidates(statusFilter || undefined),
    ]);
    setSources(srcRes.sources);
    setCandidates(candRes.candidates);
    setJobs(candRes.jobs);
  }, [statusFilter]);

  useEffect(() => {
    void load().catch((err) => {
      notify(err instanceof Error ? err.message : "Could not load discovery console.", "error");
    });
  }, [load, notify]);

  async function createSource(e: React.FormEvent) {
    e.preventDefault();
    await discoveryApi.adminCreateSource({ name, provider, queryOrUrl, defaultCategory, enabled: true });
    setName("");
    setQueryOrUrl("");
    notify("Discovery source registered.", "success");
    await load();
  }

  async function runSource(id: string) {
    try {
      const res = await discoveryApi.adminRunSource(id);
      notify(`Ingestion complete: verified=${res.verifiedPromoted ?? 0}, review=${res.manualReview ?? 0}, rejected=${res.rejected ?? 0}`, "success");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Ingestion failed.", "error");
    }
  }

  async function toggleSourceStatus(id: string, currentEnabled: boolean) {
    const next = currentEnabled ? "paused" : "enabled";
    await discoveryApi.adminToggleSource(id, next);
    notify(`Source set to ${next}.`, "info");
    await load();
  }

  async function handleApproveCandidate(id: string) {
    await discoveryApi.adminApproveCandidate(id);
    notify("Candidate verified & promoted to public catalog.", "success");
    await load();
  }

  async function handleReverifyCandidate(id: string) {
    await discoveryApi.adminReverifyCandidate(id);
    notify("Re-ran 9-stage verification pipeline.", "info");
    await load();
  }

  async function handleRejectCandidate(id: string) {
    await discoveryApi.adminRejectCandidate(id, "Rejected by administrator after evidence inspection.");
    notify("Candidate rejected.", "info");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div>
        <span className="eyebrow">AUTOMATED INGESTION &amp; 9-STAGE VERIFICATION</span>
        <h1 style={{ margin: "6px 0 4px", fontSize: "26px" }}>Discovery sources, candidates &amp; jobs</h1>
      </div>

      <form onSubmit={createSource} className="glass" style={{ padding: "14px", borderRadius: "14px", display: "grid", gridTemplateColumns: "1fr 140px 1.4fr 1fr auto", gap: "8px", alignItems: "end" }}>
        <div>
          <label className="eyebrow" htmlFor="ds-name" style={{ display: "block", marginBottom: "5px" }}>Source name</label>
          <input id="ds-name" required className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="awesome-selfhosted" />
        </div>
        <div>
          <label className="eyebrow" htmlFor="ds-prov" style={{ display: "block", marginBottom: "5px" }}>Connector</label>
          <select id="ds-prov" className="select-field" value={provider} onChange={(e) => setProvider(e.target.value as ProviderOption)}>
            <option value="awesome_list">Awesome List</option>
            <option value="ecosystems">ecosyste.ms</option>
            <option value="devshelf">DevShelf JSON</option>
            <option value="github">GitHub API</option>
            <option value="gitlab">GitLab API</option>
            <option value="codeberg">Codeberg API</option>
            <option value="hackernews">Hacker News</option>
            <option value="rss">RSS Feed</option>
          </select>
        </div>
        <div>
          <label className="eyebrow" htmlFor="ds-q" style={{ display: "block", marginBottom: "5px" }}>Query / Raw URL</label>
          <input id="ds-q" required className="input-field" value={queryOrUrl} onChange={(e) => setQueryOrUrl(e.target.value)} placeholder="https://raw.githubusercontent.com/..." />
        </div>
        <div>
          <label className="eyebrow" htmlFor="ds-cat" style={{ display: "block", marginBottom: "5px" }}>Category</label>
          <input id="ds-cat" required className="input-field" value={defaultCategory} onChange={(e) => setDefaultCategory(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">Add source</button>
      </form>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Connector</th>
              <th>Status</th>
              <th>Checkpoint</th>
              <th>Last Result</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr key={String(s.id)}>
                <td><strong>{String(s.name)}</strong></td>
                <td><span className="tag">{String(s.provider)}</span></td>
                <td>
                  <span className={`badge ${s.enabled ? "badge-success" : "badge-warning"}`}>
                    {String(s.status || (s.enabled ? "enabled" : "disabled"))}
                  </span>
                </td>
                <td><code>{String(s.checkpoint || "—")}</code></td>
                <td style={{ maxWidth: "260px", fontSize: "11.5px", color: "var(--text-2)" }}>{String(s.lastStatus || "Never run")}</td>
                <td style={{ display: "flex", gap: "6px" }}>
                  <button type="button" className="btn btn-glass" style={{ height: "28px", padding: "0 10px", fontSize: "11px" }} onClick={() => void runSource(String(s.id))}>
                    Run
                  </button>
                  <button type="button" className="btn btn-ghost" style={{ height: "28px", padding: "0 10px", fontSize: "11px" }} onClick={() => void toggleSourceStatus(String(s.id), Boolean(s.enabled))}>
                    {s.enabled ? "Pause" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Discovery Candidates Review Queue */}
      <section className="glass" style={{ padding: "18px", borderRadius: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <div>
            <span className="eyebrow">DISCOVERY CANDIDATES ({candidates.length})</span>
            <h2 style={{ fontSize: "18px", margin: "4px 0 0" }}>Verification evidence &amp; contradiction queue</h2>
          </div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {["NEEDS_MANUAL_REVIEW", "VERIFIED", "REJECTED", "UNAVAILABLE", ""].map((st) => (
              <button
                key={st || "ALL"}
                type="button"
                className={`chip ${statusFilter === st ? "is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st ? st.replace(/_/g, " ") : "All"}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "grid", gap: "10px" }}>
          {candidates.map((c) => {
            const norm = (c.normalized || {}) as Record<string, unknown>;
            const conflicts = (c.conflicts || []) as string[];
            return (
              <div key={String(c.id)} className="glass" style={{ padding: "14px", borderRadius: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong>{String(norm.name || "Candidate")}</strong>
                      <span className="tag">{String(c.provider)} · {String(c.reliabilityTier)}</span>
                      <span className="badge">{String(c.status)}</span>
                      <span style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text-2)" }}>
                        confidence: {String(c.confidenceScore ?? 0)}
                      </span>
                    </div>
                    <p style={{ margin: "6px 0", fontSize: "12.5px", color: "var(--text-2)" }}>{String(norm.shortDescription || "")}</p>
                    <div style={{ fontSize: "11px", color: "var(--text-3)" }}>
                      Repo: {String(norm.repositoryUrl || "—")} · Website: {String(norm.websiteUrl || "—")} · Licence: {String(norm.licence || "Unknown")} ({String(norm.granularPricing || "Unknown")})
                    </div>
                    {conflicts.length > 0 && (
                      <div style={{ marginTop: "6px", color: "var(--warning)", fontSize: "11.5px" }}>
                        ⚠ Contradictions: {conflicts.join(" | ")}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                    <button type="button" className="btn btn-primary" style={{ height: "30px", fontSize: "11px" }} onClick={() => void handleApproveCandidate(String(c.id))}>
                      Approve &amp; publish
                    </button>
                    <button type="button" className="btn btn-glass" style={{ height: "30px", fontSize: "11px" }} onClick={() => void handleReverifyCandidate(String(c.id))}>
                      Re-verify
                    </button>
                    <button type="button" className="btn btn-danger" style={{ height: "30px", fontSize: "11px" }} onClick={() => void handleRejectCandidate(String(c.id))}>
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {candidates.length === 0 && (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--text-2)", fontSize: "13px" }}>
              No candidates matching this filter. Run a discovery source above to ingest and verify new entries.
            </div>
          )}
        </div>
      </section>

      {/* Ingestion Job Logs */}
      <section>
        <span className="eyebrow" style={{ marginBottom: "8px" }}>RECENT INGESTION JOBS ({jobs.length})</span>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Type</th>
                <th>Status</th>
                <th>Found / Verified / Rejected</th>
                <th>Checkpoint</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={String(j.id)}>
                  <td><code>{String(j.sourceId)}</code></td>
                  <td>{String(j.jobType || "manual")}</td>
                  <td>{String(j.status)}</td>
                  <td>{String(j.projectsFound ?? 0)} / {String(j.recordsVerified ?? 0)} / {String(j.recordsRejected ?? 0)}</td>
                  <td><code>{String(j.checkpoint || "—")}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
