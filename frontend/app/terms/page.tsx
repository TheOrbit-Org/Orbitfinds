import type { Metadata } from "next";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { PRODUCT_NAME, TERMS_VERSION } from "@/lib/config";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: `Terms and Conditions governing ${PRODUCT_NAME}.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px", maxWidth: "880px" }}>
        <span className="eyebrow">LEGAL · VERSION {TERMS_VERSION} · LAST UPDATED DEC 2026</span>
        <h1 style={{ fontSize: "38px", margin: "10px 0 20px", letterSpacing: "-0.04em" }}>Terms and Conditions</h1>
        <article className="glass" style={{ padding: "28px", borderRadius: "16px", display: "flex", flexDirection: "column", gap: "16px", color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.75 }}>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>1. theorbit.in Ecosystem Membership &amp; Cross-Product Rules</h2>
            <p style={{ margin: 0 }}>
              Every account created or accessed through {PRODUCT_NAME} is a unified{" "}
              <a href="https://theorbit.in" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", fontWeight: 600 }}>
                theorbit.in
              </a>{" "}
              Orbit Member account. Even if you sign up or sign in directly on {PRODUCT_NAME} without visiting{" "}
              <strong>theorbit.in</strong> first, you become a registered Orbit Member and agree to the ecosystem-wide{" "}
              <strong>theorbit.in</strong> Rules &amp; Terms—giving you single-identity access across every Orbit product
              without creating duplicate accounts.
            </p>
          </section>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>2. Product Use &amp; Account Integrity</h2>
            <p style={{ margin: 0 }}>
              Accounts authenticate solely via Orbit Central Auth. Provide accurate details, safeguard your credentials,
              and never create duplicate accounts for the same person or email across Orbit apps.
            </p>
          </section>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>3. Project Submissions &amp; Verification</h2>
            <p style={{ margin: 0 }}>Submitted listings must link to official websites or repositories. {PRODUCT_NAME} performs automated pre-checks and human verification without executing third-party repository code.</p>
          </section>
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>4. Acceptable Conduct</h2>
            <p style={{ margin: 0 }}>Artificial metric manipulation, SSRF probing, unauthorized scraping, and abusive submissions are prohibited across both <strong>theorbit.in</strong> and {PRODUCT_NAME}.</p>
          </section>
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}
