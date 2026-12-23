"use client";

import {
  addEdge,
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useRef, useState } from "react";
import type { DiagramEdge, DiagramNode } from "@/types/discovery";

interface Point {
  x: number;
  y: number;
}

interface EditableNodeData extends Record<string, unknown> {
  label: string;
  onRename?: (id: string, nextLabel: string) => void;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EditableBoxNode({ id, data, selected }: NodeProps<Node<EditableNodeData>>) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(data.label || ""));
  const inputRef = useRef<HTMLInputElement>(null);

  function startEditing(e: React.MouseEvent | React.TouchEvent) {
    e.stopPropagation();
    setDraft(String(data.label || ""));
    setEditing(true);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  }

  function commit() {
    const next = draft.trim() || String(data.label || "Node");
    setEditing(false);
    if (next !== data.label && typeof data.onRename === "function") {
      data.onRename(id, next);
    }
  }

  return (
    <div
      onDoubleClick={startEditing}
      title="Double-click to rename"
      style={{
        width: "100%",
        height: "100%",
        minWidth: "120px",
        minHeight: "48px",
        background: "#151926",
        color: "#f4f2ed",
        border: selected ? "1.5px solid #ff4f38" : "1.5px solid #3f4863",
        borderRadius: "10px",
        padding: "10px 14px",
        fontSize: "12.5px",
        fontWeight: 600,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        boxSizing: "border-box",
        cursor: "pointer",
      }}
    >
      <Handle type="target" position={Position.Top} style={{ background: "#151926", border: "1.5px solid #f4f2ed", width: 8, height: 8 }} />
      {editing ? (
        <input
          ref={inputRef}
          className="nodrag"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setEditing(false);
            }
          }}
          style={{
            width: "100%",
            background: "#0b0d14",
            color: "#ffffff",
            border: "1px solid #ff4f38",
            borderRadius: "5px",
            padding: "3px 6px",
            fontSize: "12.5px",
            fontWeight: 600,
            textAlign: "center",
            outline: "none",
          }}
        />
      ) : (
        <span style={{ wordBreak: "break-word" }}>{String(data.label || "Node")}</span>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: "#151926", border: "1.5px solid #f4f2ed", width: 8, height: 8 }} />
    </div>
  );
}

const NODE_TYPES = { editableBox: EditableBoxNode };

function buildDiagramSvg(nodes: Node[], edges: Edge[], title: string): { svg: string; width: number; height: number } {
  const pad = 60;
  const boxes = nodes.map((n) => {
    const w = typeof n.style?.width === "number" ? n.style.width : 170;
    const h = typeof n.style?.height === "number" ? n.style.height : 56;
    return {
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      w,
      h,
      label: String((n.data as { label?: string })?.label || "Node"),
    };
  });

  if (boxes.length === 0) {
    return {
      width: 600,
      height: 300,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="100%" height="100%" fill="#0b0d14"/><text x="300" y="155" fill="#9ca3af" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14">${escapeXml(title || "Empty Diagram")}</text></svg>`,
    };
  }

  const minX = Math.min(...boxes.map((b) => b.x)) - pad;
  const minY = Math.min(...boxes.map((b) => b.y)) - pad;
  const maxX = Math.max(...boxes.map((b) => b.x + b.w)) + pad;
  const maxY = Math.max(...boxes.map((b) => b.y + b.h)) + pad;
  const width = Math.max(400, Math.ceil(maxX - minX));
  const height = Math.max(240, Math.ceil(maxY - minY));
  const byId = new Map(boxes.map((b) => [b.id, b]));

  const edgeSvg = edges
    .map((e) => {
      const s = byId.get(e.source);
      const t = byId.get(e.target);
      if (!s || !t) return "";
      const x1 = s.x - minX + s.w / 2;
      const y1 = s.y - minY + s.h;
      const x2 = t.x - minX + t.w / 2;
      const y2 = t.y - minY;
      const cy = (y1 + y2) / 2;
      const label = typeof e.label === "string" ? e.label : "";
      const labelSvg = label
        ? `<rect x="${(x1 + x2) / 2 - 28}" y="${cy - 11}" width="56" height="22" rx="5" fill="#151926" stroke="#3f4863"/><text x="${(x1 + x2) / 2}" y="${cy + 4}" fill="#f4f2ed" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10">${escapeXml(label)}</text>`
        : "";
      return `<path d="M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}" fill="none" stroke="#f2a46f" stroke-width="2"/>${labelSvg}`;
    })
    .join("");

  const boxSvg = boxes
    .map((b) => {
      const x = b.x - minX;
      const y = b.y - minY;
      return `<rect x="${x}" y="${y}" width="${b.w}" height="${b.h}" rx="10" fill="#151926" stroke="#3f4863" stroke-width="1.5"/><text x="${x + b.w / 2}" y="${y + b.h / 2 + 4}" fill="#f4f2ed" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="600">${escapeXml(b.label)}</text>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#0b0d14"/>${edgeSvg}${boxSvg}</svg>`;
  return { svg, width, height };
}

function DiagramCanvasInner({
  initialNodes,
  initialEdges,
  onSave,
  diagramName = "orbit-diagram",
}: {
  initialNodes: DiagramNode[];
  initialEdges: DiagramEdge[];
  onSave: (nodes: DiagramNode[], edges: DiagramEdge[]) => Promise<void>;
  diagramName?: string;
}) {
  const { screenToFlowPosition } = useReactFlow();
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<EditableNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(
    initialEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      style: { stroke: "#f2a46f", strokeWidth: 2 },
    }))
  );

  const [newLabel, setNewLabel] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [saving, setSaving] = useState(false);

  // Freehand draw → auto box mode
  const [drawMode, setDrawMode] = useState(false);
  const [stroke, setStroke] = useState<Point[]>([]);
  const isDrawingRef = useRef(false);
  const initializedRef = useRef(false);

  const handleRenameNode = useCallback(
    (id: string, nextLabel: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: nextLabel } } : n))
      );
      setEditLabel((prev) => (selectedNodeId === id ? nextLabel : prev));
    },
    [setNodes, selectedNodeId]
  );

  if (!initializedRef.current) {
    initializedRef.current = true;
    setNodes(
      initialNodes.map((n) => ({
        id: n.id,
        type: "editableBox",
        position: n.position,
        data: { label: String(n.data?.label || "Node"), onRename: handleRenameNode },
        style: { width: 170, height: 56 },
      }))
    );
  }

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) => addEdge({ ...connection, style: { stroke: "#f2a46f", strokeWidth: 2 } }, eds)),
    [setEdges]
  );

  function addNode() {
    const label = newLabel.trim() || `Service ${nodes.length + 1}`;
    const id = `node-${Date.now()}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: "editableBox",
        position: { x: 140 + (nds.length % 4) * 190, y: 120 + Math.floor(nds.length / 4) * 120 },
        data: { label, onRename: handleRenameNode },
        style: { width: 170, height: 56 },
      },
    ]);
    setNewLabel("");
  }

  function updateSelectedNode() {
    if (!selectedNodeId || !editLabel.trim()) return;
    handleRenameNode(selectedNodeId, editLabel.trim());
  }

  function deleteSelectedNode() {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
    setEditLabel("");
  }

  function getLocalPoint(e: React.PointerEvent<SVGSVGElement>): Point {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    return {
      x: e.clientX - (rect?.left ?? 0),
      y: e.clientY - (rect?.top ?? 0),
    };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    setStroke([getLocalPoint(e)]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!isDrawingRef.current) return;
    setStroke((prev) => [...prev, getLocalPoint(e)]);
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);

    const pts = stroke;
    setStroke([]);
    if (pts.length < 2) return;

    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect) return;

    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    if (maxX - minX < 24 && maxY - minY < 24) return;

    const topLeft = screenToFlowPosition({ x: rect.left + minX, y: rect.top + minY });
    const bottomRight = screenToFlowPosition({ x: rect.left + maxX, y: rect.top + maxY });

    const width = Math.max(120, Math.round(bottomRight.x - topLeft.x));
    const height = Math.max(54, Math.round(bottomRight.y - topLeft.y));

    const label = newLabel.trim() || `Box ${nodes.length + 1}`;
    const id = `node-${Date.now()}`;

    setNodes((nds) => [
      ...nds,
      {
        id,
        type: "editableBox",
        position: { x: Math.round(topLeft.x), y: Math.round(topLeft.y) },
        data: { label, onRename: handleRenameNode },
        style: { width, height },
      },
    ]);
    setSelectedNodeId(id);
    setEditLabel(label);
    setNewLabel("");
  }

  function exportSvg() {
    const safeName = diagramName.toLowerCase().replace(/[^a-z0-9-_]+/g, "-") || "orbit-diagram";
    const { svg } = buildDiagramSvg(nodes, edges, diagramName);
    triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${safeName}.svg`);
  }

  function exportPng() {
    const safeName = diagramName.toLowerCase().replace(/[^a-z0-9-_]+/g, "-") || "orbit-diagram";
    const { svg, width, height } = buildDiagramSvg(nodes, edges, diagramName);
    const img = new Image();
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) triggerDownload(blob, `${safeName}.png`);
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  function exportJson() {
    const safeName = diagramName.toLowerCase().replace(/[^a-z0-9-_]+/g, "-") || "orbit-diagram";
    const payload = {
      name: diagramName,
      exportedAt: new Date().toISOString(),
      nodes: nodes.map((n) => ({
        id: n.id,
        position: n.position,
        width: typeof n.style?.width === "number" ? n.style.width : 170,
        height: typeof n.style?.height === "number" ? n.style.height : 56,
        label: String(n.data?.label || "Node"),
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: typeof e.label === "string" ? e.label : undefined,
      })),
    };
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      `${safeName}.json`
    );
  }

  async function handlePersist() {
    setSaving(true);
    try {
      const payloadNodes: DiagramNode[] = nodes.map((n) => ({
        id: n.id,
        position: n.position,
        data: { label: String(n.data?.label || "Node") },
      }));
      const payloadEdges: DiagramEdge[] = edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: typeof e.label === "string" ? e.label : undefined,
      }));
      await onSave(payloadNodes, payloadEdges);
    } finally {
      setSaving(false);
    }
  }

  const strokePath = stroke
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  return (
    <div>
      <div
        className="dash-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "12px",
          padding: "12px 14px",
          alignItems: "center",
        }}
      >
        <input
          aria-label="New node label"
          className="input-field"
          style={{ width: "180px", height: "38px" }}
          placeholder="Label (e.g. Redis)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <button type="button" className="btn btn-glass" style={{ height: "38px" }} onClick={addNode}>
          + Add node
        </button>

        <button
          type="button"
          className={drawMode ? "btn btn-primary" : "btn btn-glass"}
          style={{ height: "38px", gap: "6px" }}
          onClick={() => setDrawMode((prev) => !prev)}
          title="Sketch anywhere on the canvas — automatically converts to a clean box"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
          <span>{drawMode ? "Drawing ON" : "Freehand → Box"}</span>
        </button>

        {selectedNodeId && (
          <>
            <input
              aria-label="Rename selected node"
              className="input-field"
              style={{ width: "150px", height: "38px" }}
              value={editLabel}
              onChange={(e) => setEditLabel(e.target.value)}
            />
            <button type="button" className="btn btn-glass" style={{ height: "38px" }} onClick={updateSelectedNode}>
              Rename
            </button>
            <button type="button" className="btn-danger" style={{ height: "38px" }} onClick={deleteSelectedNode}>
              Delete
            </button>
          </>
        )}

        <div style={{ display: "flex", gap: "6px", marginLeft: "auto", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-glass" style={{ height: "38px", fontSize: "12px" }} onClick={exportPng}>
            PNG ↓
          </button>
          <button type="button" className="btn btn-glass" style={{ height: "38px", fontSize: "12px" }} onClick={exportSvg}>
            SVG ↓
          </button>
          <button type="button" className="btn btn-glass" style={{ height: "38px", fontSize: "12px" }} onClick={exportJson}>
            JSON ↓
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: "38px" }}
            disabled={saving}
            onClick={() => void handlePersist()}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      <p style={{ margin: "0 0 8px", fontSize: "12px", color: drawMode ? "#ff7a59" : "var(--text-2)" }}>
        {drawMode
          ? "Freehand mode ON — sketch any rough rectangle on the canvas and release to auto-snap into a clean box."
          : "Tip: Double-click any box to rename it inline, or export your diagram as PNG / SVG / JSON."}
      </p>

      <div
        ref={canvasWrapRef}
        style={{
          position: "relative",
          height: "560px",
          border: drawMode ? "1.5px dashed #ff4f38" : "1.5px solid #272d40",
          borderRadius: "12px",
          background: "#0b0d14",
          overflow: "hidden",
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_ev, node) => {
            setSelectedNodeId(node.id);
            setEditLabel(String(node.data?.label || ""));
          }}
          fitView
        >
          <Background color="#24293a" gap={20} />
          <Controls
            style={{
              background: "#121622",
              border: "1px solid #2f3649",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          />
          <MiniMap
            nodeColor="#ff7a59"
            maskColor="rgba(9,10,16,0.78)"
            style={{
              background: "#121622",
              border: "1px solid #2f3649",
              borderRadius: "8px",
            }}
          />
        </ReactFlow>

        {drawMode && (
          <svg
            width="100%"
            height="100%"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 10,
              cursor: "crosshair",
              touchAction: "none",
            }}
          >
            {strokePath && (
              <path
                d={strokePath}
                fill="rgba(255, 79, 56, 0.08)"
                stroke="#ff6b4a"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        )}
      </div>
    </div>
  );
}

export function DiagramCanvas(props: {
  initialNodes: DiagramNode[];
  initialEdges: DiagramEdge[];
  onSave: (nodes: DiagramNode[], edges: DiagramEdge[]) => Promise<void>;
  diagramName?: string;
}) {
  return (
    <ReactFlowProvider>
      <DiagramCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
