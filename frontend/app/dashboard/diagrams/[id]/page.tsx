"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import type { DiagramEdge, DiagramNode, InfrastructureDiagramItem } from "@/types/discovery";

const LazyDiagramCanvas = dynamic(
  () => import("@/components/diagrams/LazyDiagramCanvas").then((m) => m.DiagramCanvas),
  { ssr: false, loading: () => <p style={{ color: "#9697a0" }}>Loading React Flow editor...</p> }
);

export default function DiagramEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useAuth();
  const [diagram, setDiagram] = useState<InfrastructureDiagramItem | null>(null);
  const [rename, setRename] = useState("");

  useEffect(() => {
    if (!id) return;
    discoveryApi
      .getDiagram(id)
      .then((res) => {
        setDiagram(res.diagram);
        setRename(res.diagram.name);
      })
      .catch(() => {});
  }, [id]);

  async function handleSave(nodes: DiagramNode[], edges: DiagramEdge[]) {
    if (!diagram) return;
    try {
      const res = await discoveryApi.updateDiagram(diagram.id, {
        name: rename.trim() || diagram.name,
        nodes,
        edges,
      });
      setDiagram(res.diagram);
      notify("Diagram saved to MongoDB.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save diagram.", "error");
    }
  }

  if (!diagram) {
    return <p style={{ color: "#9697a0" }}>Loading diagram...</p>;
  }

  return (
    <div>
      <Link className="back-link" href="/dashboard/diagrams">
        ← Back to diagrams
      </Link>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "12px 0 16px" }}>
        <input
          aria-label="Diagram title"
          className="input-field"
          style={{ maxWidth: "360px", fontSize: "18px", fontWeight: 700 }}
          value={rename}
          onChange={(e) => setRename(e.target.value)}
        />
      </div>
      <LazyDiagramCanvas
        initialNodes={diagram.nodes}
        initialEdges={diagram.edges}
        diagramName={rename.trim() || diagram.name}
        onSave={handleSave}
      />
    </div>
  );
}
