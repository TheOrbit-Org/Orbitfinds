"use client";

import { Reorder } from "framer-motion";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { CollectionItem, Project } from "@/types/discovery";

export default function CollectionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useAuth();
  const [collection, setCollection] = useState<CollectionItem | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [rename, setRename] = useState("");
  const [addSlug, setAddSlug] = useState("");

  useEffect(() => {
    if (!id) return;
    discoveryApi
      .getCollection(id)
      .then((res) => {
        setCollection(res.collection);
        setProjects(res.projects);
        setRename(res.collection.name);
      })
      .catch(() => {});
  }, [id]);

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!collection || !rename.trim()) return;
    const res = await discoveryApi.updateCollection(collection.id, { name: rename.trim() });
    setCollection(res.collection);
    notify("Collection renamed.", "success");
  }

  async function handleAddSlug(e: React.FormEvent) {
    e.preventDefault();
    if (!collection || !addSlug.trim()) return;
    try {
      await discoveryApi.addToCollection(collection.id, addSlug.trim().toLowerCase());
      const fresh = await discoveryApi.getCollection(collection.id);
      setCollection(fresh.collection);
      setProjects(fresh.projects);
      setAddSlug("");
      notify("Project added to collection.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add project.", "error");
    }
  }

  async function handleRemove(slug: string) {
    if (!collection) return;
    await discoveryApi.removeFromCollection(collection.id, slug);
    setProjects((prev) => prev.filter((p) => p.slug !== slug));
    notify("Removed from collection.", "info");
  }

  if (!collection) {
    return <p style={{ color: "var(--text-2)" }}>Loading collection...</p>;
  }

  return (
    <div>
      <Link href="/dashboard/collections" style={{ color: "var(--text-2)", fontSize: "12px" }}>
        ← Back to collections
      </Link>
      <h1 style={{ margin: "10px 0 6px", fontSize: "28px" }}>{collection.name}</h1>
      <p style={{ color: "var(--text-2)", fontSize: "13px", marginBottom: "18px" }}>{collection.description}</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <form onSubmit={handleRename} className="glass" style={{ padding: "16px", borderRadius: "14px", display: "flex", gap: "8px", alignItems: "end" }}>
          <div style={{ flex: 1 }}>
            <label className="eyebrow" htmlFor="col-ren" style={{ display: "block", marginBottom: "6px" }}>Rename collection</label>
            <input id="col-ren" className="input-field" value={rename} onChange={(e) => setRename(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-glass">Save</button>
        </form>

        <form onSubmit={handleAddSlug} className="glass" style={{ padding: "16px", borderRadius: "14px", display: "flex", gap: "8px", alignItems: "end" }}>
          <div style={{ flex: 1 }}>
            <label className="eyebrow" htmlFor="col-add" style={{ display: "block", marginBottom: "6px" }}>Add project by slug</label>
            <input id="col-add" className="input-field" value={addSlug} onChange={(e) => setAddSlug(e.target.value)} placeholder="e.g. ollama, hoppscotch" />
          </div>
          <button type="submit" className="btn btn-primary">Add</button>
        </form>
      </div>

      {projects.length === 0 ? (
        <div className="glass" style={{ padding: "40px 16px", textAlign: "center", borderRadius: "14px" }}>
          <h3 style={{ margin: "0 0 6px" }}>No projects in this collection</h3>
          <p style={{ color: "var(--text-2)", margin: 0 }}>Add a project from any detail page or by slug above.</p>
        </div>
      ) : (
        <Reorder.Group axis="y" values={projects} onReorder={setProjects} style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
          {projects.map((p) => (
            <Reorder.Item
              key={p.slug}
              value={p}
              className="glass"
              style={{ padding: "14px 16px", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", cursor: "grab" }}
            >
              <div>
                <Link href={`/project/${p.slug}`} style={{ fontWeight: 650, fontSize: "14px" }}>
                  {p.name}
                </Link>
                <div style={{ fontSize: "12px", color: "var(--text-2)" }}>{p.shortDescription}</div>
              </div>
              <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                <Link className="btn btn-glass" style={{ height: "30px", fontSize: "11px" }} href={`/project/${p.slug}`}>Open ↗</Link>
                <button type="button" className="btn btn-danger" style={{ height: "30px", fontSize: "11px" }} onClick={() => void handleRemove(p.slug)}>
                  Remove
                </button>
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}
    </div>
  );
}
