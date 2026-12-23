"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { CategoryItem } from "@/types/discovery";

export default function AdminCategoriesPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [featured, setFeatured] = useState(false);

  async function load() {
    const res = await discoveryApi.adminCategories();
    setItems(res.items);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await discoveryApi.adminSaveCategory({ name, note, featured });
    setName("");
    setNote("");
    setFeatured(false);
    notify("Category saved.", "success");
    await load();
  }

  async function handleDelete(slug: string) {
    await discoveryApi.adminDeleteCategory(slug);
    setItems((prev) => prev.filter((c) => c.slug !== slug));
    notify("Category deleted.", "info");
  }

  return (
    <div>
      <span className="eyebrow">TAXONOMY</span>
      <h1 style={{ margin: "8px 0 14px", fontSize: "26px" }}>Category management</h1>

      <form onSubmit={handleAdd} className="detail-panel" style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr auto auto", gap: "10px", alignItems: "end", marginBottom: "18px" }}>
        <div className="form-field">
          <label htmlFor="cat-n">Category name</label>
          <input id="cat-n" required className="form-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Observability" />
        </div>
        <div className="form-field">
          <label htmlFor="cat-note">Short subtitle</label>
          <input id="cat-note" required className="form-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Watch systems clearly" />
        </div>
        <label className="consent-box" style={{ height: "38px", alignItems: "center" }}>
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
          <span>Featured</span>
        </label>
        <button type="submit" className="button button-light">Save category</button>
      </form>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Subtitle</th>
              <th>Featured</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.slug}>
                <td><strong>{c.name}</strong></td>
                <td>{c.note}</td>
                <td>{c.featured ? "Yes" : "No"}</td>
                <td>
                  <button type="button" className="button button-danger" style={{ height: "28px", padding: "0 10px", fontSize: "10px" }} onClick={() => void handleDelete(c.slug)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
