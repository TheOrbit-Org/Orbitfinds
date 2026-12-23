"use client";

import { useState } from "react";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import {
  BookmarkGlyph,
  CheckGlyph,
  ClockGlyph,
  DiagramGlyph,
  FlameGlyph,
  LayersGlyph,
  RocketGlyph,
  SearchGlyph,
  ShieldCheckGlyph,
  StarGlyph,
  UploadGlyph,
} from "@/components/ui/Icons";

export default function StyleguidePage() {
  const [tab, setTab] = useState("tokens");

  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "48px 24px 80px" }}>
        <span className="eyebrow">DEV STYLEGUIDE · DESIGN SYSTEM</span>
        <h1 style={{ fontSize: "36px", letterSpacing: "-0.04em", margin: "8px 0 8px" }}>
          Orbit Finds <span className="gradient-text">UI Kit</span>
        </h1>
        <p style={{ color: "var(--text-2)", marginBottom: "24px" }}>
          Design tokens, glassmorphism layers, Framer Motion primitives, and custom SVG icons.
        </p>

        <div style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
          {["tokens", "glass", "controls", "icons"].map((t) => (
            <button key={t} type="button" className={`chip ${tab === t ? "is-active" : ""}`} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>

        {tab === "tokens" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }}>
            {[
              ["--bg", "#0A0A0A"],
              ["--surface", "#111111"],
              ["--surface-2", "#171717"],
              ["--border", "#262626"],
              ["--accent-from", "#FF7A18"],
              ["--accent-to", "#8B5CF6"],
              ["--success", "#3DDC84"],
              ["--warning", "#F5B93B"],
            ].map(([name, val]) => (
              <div key={name} className="glass" style={{ padding: "14px", borderRadius: "12px" }}>
                <div style={{ height: "44px", borderRadius: "8px", background: val, border: "1px solid #333", marginBottom: "8px" }} />
                <strong>{name}</strong>
                <div style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text-2)" }}>{val}</div>
              </div>
            ))}
          </div>
        )}

        {tab === "glass" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div className="glass" style={{ padding: "24px", borderRadius: "16px" }}>
              <h3>.glass</h3>
              <p style={{ color: "var(--text-2)" }}>Subtle 16px blur with 8% border highlight.</p>
            </div>
            <div className="glass-strong" style={{ padding: "24px", borderRadius: "16px" }}>
              <h3>.glass-strong</h3>
              <p style={{ color: "var(--text-2)" }}>Elevated 24px blur for overlays, dialogs, and featured surfaces.</p>
            </div>
          </div>
        )}

        {tab === "controls" && (
          <div className="glass" style={{ padding: "24px", borderRadius: "16px", display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
            <button type="button" className="btn btn-primary">Primary Gradient</button>
            <button type="button" className="btn btn-glass">Secondary Glass</button>
            <button type="button" className="btn btn-ghost">Ghost Button</button>
            <span className="badge badge-success">Repository verified</span>
            <span className="badge badge-warning">Under review</span>
            <span className="badge badge-danger">Needs attention</span>
          </div>
        )}

        {tab === "icons" && (
          <div className="glass" style={{ padding: "24px", borderRadius: "16px", display: "flex", flexWrap: "wrap", gap: "16px" }}>
            {[SearchGlyph, BookmarkGlyph, LayersGlyph, DiagramGlyph, UploadGlyph, ShieldCheckGlyph, FlameGlyph, RocketGlyph, StarGlyph, CheckGlyph, ClockGlyph].map((Icon, idx) => (
              <div key={idx} style={{ width: "44px", height: "44px", borderRadius: "10px", border: "1px solid var(--border)", display: "grid", placeItems: "center" }}>
                <Icon className="w-5 h-5" />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
