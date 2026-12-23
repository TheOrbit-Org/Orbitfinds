"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { Project } from "@/types/discovery";

export default function AdminProjectsPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<Array<Project & { status: string }>>([]);

  async function load() {
    const res = await discoveryApi.adminProjects();
    setItems(res.items);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  async function toggleEditorsPick(p: Project & { status: string }) {
    await discoveryApi.adminUpdateProject(p.slug, { editorsPick: !p.editorsPick });
    notify(`Updated Editor's Pick for ${p.name}.`, "success");
    await load();
  }

  async function verifyAll(p: Project & { status: string }) {
    await discoveryApi.adminUpdateProject(p.slug, {
      verification: {
        repositoryVerified: Boolean(p.repository),
        officialWebsiteChecked: Boolean(p.website),
        licenceChecked: Boolean(p.licence),
        maintainerOwnershipVerified: true,
        maintenanceChecked: true,
      },
    });
    notify(`Verification evidence updated for ${p.name}.`, "success");
    await load();
  }

  async function handleDelete(slug: string) {
    await discoveryApi.adminDeleteProject(slug);
    setItems((prev) => prev.filter((x) => x.slug !== slug));
    notify("Project deleted.", "info");
  }

  return (
    <div>
      <span className="eyebrow">CATALOG MANAGEMENT</span>
      <h1 style={{ margin: "8px 0 14px", fontSize: "26px" }}>Projects &amp; Verification</h1>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Project</th>
              <th>Category</th>
              <th>Status</th>
              <th>Editor&rsquo;s Pick</th>
              <th>Verification</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.slug}>
                <td>
                  <Link href={`/project/${p.slug}`}>
                    <strong>{p.name}</strong>
                  </Link>
                </td>
                <td>{p.category}</td>
                <td><span className="badge badge-approved">{p.status}</span></td>
                <td>
                  <button type="button" className="button button-outline" style={{ height: "28px", padding: "0 10px", fontSize: "10px" }} onClick={() => void toggleEditorsPick(p)}>
                    {p.editorsPick ? "Featured ✓" : "Feature"}
                  </button>
                </td>
                <td>
                  <button type="button" className="button button-outline" style={{ height: "28px", padding: "0 10px", fontSize: "10px" }} onClick={() => void verifyAll(p)}>
                    {p.verification?.maintainerOwnershipVerified ? "Verified ✓" : "Mark verified"}
                  </button>
                </td>
                <td>
                  <button type="button" className="button button-danger" style={{ height: "28px", padding: "0 10px", fontSize: "10px" }} onClick={() => void handleDelete(p.slug)}>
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
