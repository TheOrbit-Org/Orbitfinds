"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { InfrastructureDiagramItem } from "@/types/discovery";

export default function DiagramsListPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<InfrastructureDiagramItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function load() {
    setError(null);
    try {
      const res = await discoveryApi.listDiagrams();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load diagrams.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await discoveryApi.createDiagram({ name: name.trim(), description: description.trim() });
      setName("");
      setDescription("");
      await load();
      notify("Infrastructure diagram created.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to create diagram.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string, diagName: string) {
    if (!window.confirm(`Delete diagram "${diagName}"?`)) return;
    try {
      await discoveryApi.deleteDiagram(id);
      setItems((prev) => prev.filter((d) => d.id !== id));
      notify("Diagram deleted.", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to delete diagram.", "error");
    }
  }

  return (
    <div>
      <div className="dash-header">
        <div>
          <span className="eyebrow">ARCHITECTURE STUDIO</span>
          <h1>
            Infrastructure diagrams{" "}
            {!loading && <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>{items.length}</span>}
          </h1>
          <p className="dash-sub">Map self-hosted services, APIs, databases, and reverse proxies visually.</p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="dash-card dash-form-row" style={{ marginBottom: "20px" }}>
        <div>
          <label className="dash-label" htmlFor="d-name">Diagram name</label>
          <input
            id="d-name"
            required
            className="input-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Self-Hosted Edge Stack"
          />
        </div>
        <div>
          <label className="dash-label" htmlFor="d-desc">Description</label>
          <input
            id="d-desc"
            className="input-field"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Caddy + Fastify + MongoDB topology"
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ height: "42px" }} disabled={creating}>
          {creating ? "Creating..." : "Create diagram →"}
        </button>
      </form>

      {error && (
        <div className="alert-box" style={{ marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="dash-grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className="dash-skeleton" style={{ height: "130px" }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="dash-empty">
          <h3>No diagrams yet</h3>
          <p>Create your first interactive React Flow architecture diagram above.</p>
        </div>
      ) : (
        <div className="dash-grid">
          {items.map((diag) => (
            <article key={diag.id} className="dash-card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <strong style={{ fontSize: "15px" }}>{diag.name}</strong>
                <span className="badge">{diag.nodes.length} nodes</span>
              </div>
              <p className="dash-sub" style={{ flex: 1 }}>
                {diag.description || "Interactive architecture canvas"}
              </p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid var(--border)" }}>
                <Link className="details-link" href={`/dashboard/diagrams/${diag.id}`}>
                  Open editor →
                </Link>
                <button type="button" className="btn-danger" onClick={() => void handleDelete(diag.id, diag.name)}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
