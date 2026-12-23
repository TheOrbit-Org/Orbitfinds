"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { CollectionItem } from "@/types/discovery";

export default function CollectionsPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    setError(null);
    try {
      const res = await discoveryApi.listCollections();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load collections.");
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
      await discoveryApi.createCollection({ name: name.trim(), description: description.trim() });
      setName("");
      setDescription("");
      await load();
      notify("Collection created.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to create collection.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string, colName: string) {
    if (!window.confirm(`Delete collection "${colName}"?`)) return;
    try {
      await discoveryApi.deleteCollection(id);
      setItems((prev) => prev.filter((c) => c.id !== id));
      notify("Collection deleted.", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to delete collection.", "error");
    }
  }

  return (
    <div>
      <div className="dash-header">
        <div>
          <span className="eyebrow">CURATED STACKS</span>
          <h1>
            Collections{" "}
            {!loading && <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>{items.length}</span>}
          </h1>
          <p className="dash-sub">Group saved projects into focused stacks for your apps or homelab.</p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="dash-card dash-form-row" style={{ marginBottom: "20px" }}>
        <div>
          <label className="dash-label" htmlFor="c-name">Collection name</label>
          <input
            id="c-name"
            required
            className="input-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Homelab Essentials"
          />
        </div>
        <div>
          <label className="dash-label" htmlFor="c-desc">Description</label>
          <input
            id="c-desc"
            className="input-field"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Self-hosted services for my server"
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ height: "42px" }} disabled={creating}>
          {creating ? "Creating..." : "Create →"}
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
          <h3>No collections yet</h3>
          <p>Create your first collection above to organize saved tools into reusable stacks.</p>
        </div>
      ) : (
        <div className="dash-grid">
          {items.map((col) => (
            <article key={col.id} className="dash-card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <strong style={{ fontSize: "15px" }}>{col.name}</strong>
                <span className="badge">{col.projectSlugs.length} projects</span>
              </div>
              <p className="dash-sub" style={{ flex: 1 }}>
                {col.description || "No description provided."}
              </p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid var(--border)" }}>
                <Link className="details-link" href={`/dashboard/collections/${col.id}`}>
                  Open collection →
                </Link>
                <button type="button" className="btn-danger" onClick={() => void handleDelete(col.id, col.name)}>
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
