"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { UserIdeaItem } from "@/types/discovery";

export default function PersonalIdeasPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<UserIdeaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const res = await discoveryApi.listIdeas();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load ideas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await discoveryApi.updateIdea(editingId, {
          title: title.trim(),
          description: description.trim(),
          notes: notes.trim(),
        });
        setEditingId(null);
        notify("Idea updated.", "success");
      } else {
        await discoveryApi.createIdea({
          title: title.trim(),
          description: description.trim(),
          notes: notes.trim(),
        });
        notify("Idea saved.", "success");
      }
      setTitle("");
      setDescription("");
      setNotes("");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save idea.", "error");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(idea: UserIdeaItem) {
    setEditingId(idea.id);
    setTitle(idea.title);
    setDescription(idea.description);
    setNotes(idea.notes);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id: string, ideaTitle: string) {
    if (!window.confirm(`Delete idea "${ideaTitle}"?`)) return;
    try {
      await discoveryApi.deleteIdea(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      notify("Idea removed.", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to delete idea.", "error");
    }
  }

  return (
    <div>
      <div className="dash-header">
        <div>
          <span className="eyebrow">ARCHITECTURE NOTES</span>
          <h1>
            Personal ideas{" "}
            {!loading && <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>{items.length}</span>}
          </h1>
          <p className="dash-sub">Private scratchpad for stack concepts, trade-offs, and deployment notes.</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="dash-card form-stack" style={{ marginBottom: "22px" }}>
        <div>
          <label className="dash-label" htmlFor="i-title">Idea title</label>
          <input
            id="i-title"
            required
            className="input-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Self-hosted AI + Knowledge Stack"
          />
        </div>
        <div>
          <label className="dash-label" htmlFor="i-desc">Summary</label>
          <input
            id="i-desc"
            className="input-field"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Combine Ollama, AppFlowy, and Caddy behind Tailscale"
          />
        </div>
        <div>
          <label className="dash-label" htmlFor="i-notes">Notes</label>
          <textarea
            id="i-notes"
            className="form-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write technical notes, trade-offs, or deployment reminders..."
          />
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Update idea →" : "Save idea →"}
          </button>
          {editingId && (
            <button
              type="button"
              className="btn btn-glass"
              onClick={() => {
                setEditingId(null);
                setTitle("");
                setDescription("");
                setNotes("");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="alert-box" style={{ marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: "grid", gap: "12px" }}>
          {[0, 1].map((i) => (
            <div key={i} className="dash-skeleton" style={{ height: "110px" }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="dash-empty">
          <h3>No ideas saved yet</h3>
          <p>Capture your private architecture ideas and stack experiments above.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {items.map((idea) => (
            <article key={idea.id} className="dash-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <strong style={{ fontSize: "15.5px" }}>{idea.title}</strong>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-glass"
                    style={{ height: "30px", padding: "0 11px", fontSize: "12px" }}
                    onClick={() => startEdit(idea)}
                  >
                    Edit
                  </button>
                  <button type="button" className="btn-danger" onClick={() => void handleDelete(idea.id, idea.title)}>
                    Delete
                  </button>
                </div>
              </div>
              {idea.description && (
                <p style={{ margin: "6px 0", fontSize: "13.5px" }}>{idea.description}</p>
              )}
              {idea.notes && (
                <p style={{ margin: 0, whiteSpace: "pre-line", color: "var(--text-2)", fontSize: "13px", lineHeight: 1.5 }}>
                  {idea.notes}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
