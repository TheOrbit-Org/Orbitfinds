import type { Metadata } from "next";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { PRIVACY_VERSION, PRODUCT_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `Privacy Policy for ${PRODUCT_NAME}.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px", maxWidth: "880px" }}>
        <span className="eyebrow">PRIVACY · VERSION {PRIVACY_VERSION} · LAST UPDATED DEC 2026</span>
        <h1 style={{ fontSize: "38px", margin: "10px 0 20px", letterSpacing: "-0.04em" }}>Privacy Policy</h1>
        <article className="glass" style={{ padding: "28px", borderRadius: "16px", display: "flex", flexDirection: "column", gap: "16px", color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.75 }}>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>1. theorbit.in Unified Identity &amp; Consent</h2>
            <p style={{ margin: 0 }}>
              Whether you start on{" "}
              <a href="https://theorbit.in" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", fontWeight: 600 }}>
                theorbit.in
              </a>{" "}
              or directly inside {PRODUCT_NAME}, your single Orbit Member identity (credentials and OAuth links) is stored
              solely by Orbit&rsquo;s central identity service so your membership works across all Orbit products.{" "}
              {PRODUCT_NAME} stores your Orbit subject identifier, <strong>theorbit.in</strong> &amp; product consent
              version/timestamp, device hint hashes, preferences, and workspace items.
            </p>
          </section>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>2. Telemetry &amp; Anti-Manipulation</h2>
            <p style={{ margin: 0 }}>View, save, and outbound click events use hashed request fingerprints strictly for deduplication and ranking integrity.</p>
          </section>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>3. Your Controls</h2>
            <p style={{ margin: 0 }}>Manage saved projects, collections, diagrams, and sessions anytime inside Dashboard Settings.</p>
          </section>
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}
