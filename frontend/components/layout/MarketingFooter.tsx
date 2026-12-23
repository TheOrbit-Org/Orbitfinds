"use client";

import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/config";
import { SubmitCtaLink } from "./SubmitCtaLink";

export function MarketingFooter() {
  return (
    <footer className="mkt-container" style={{ paddingTop: "48px", paddingBottom: "40px", borderTop: "1.5px solid #161616" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "28px", marginBottom: "32px" }}>
        <div>
          <Link className="wordmark" href="/">
            <span>{PRODUCT_NAME}</span>
          </Link>
          <p style={{ color: "var(--text-2)", fontSize: "12.5px", marginTop: "10px", maxWidth: "260px" }}>
            Open-source software, AI runtimes, public APIs, and genuinely free services—human-verified and searchable by intent.
          </p>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: "10px" }}>Product</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "var(--text-2)" }}>
            <Link href="/discover">Discover directory</Link>
            <Link href="/submit">Why submit</Link>
            <SubmitCtaLink style={{ textAlign: "left", color: "var(--accent-from)" }}>
              Submit your project today →
            </SubmitCtaLink>
            <Link href="/verification">Verification methodology</Link>
          </div>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: "10px" }}>Workspace</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "var(--text-2)" }}>
            <Link href="/dashboard">Overview</Link>
            <Link href="/dashboard/saved">Saved projects</Link>
            <Link href="/dashboard/collections">Collections</Link>
            <Link href="/dashboard/diagrams">Infrastructure diagrams</Link>
          </div>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: "10px" }}>Trust &amp; Legal</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "var(--text-2)" }}>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact &amp; report listing</Link>
            <Link href="/terms">Terms and Conditions</Link>
            <Link href="/privacy">Privacy Policy</Link>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", paddingTop: "18px", borderTop: "1px solid rgba(20,20,20,0.14)", color: "var(--text-3)", fontSize: "12px" }}>
        <span>{PRODUCT_NAME} · Powered by Orbit Central Auth</span>
        <span>Built for clarity, verification, and zero noise.</span>
      </div>
    </footer>
  );
}
