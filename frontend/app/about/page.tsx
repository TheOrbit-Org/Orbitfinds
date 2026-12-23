import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { SubmitCtaLink } from "@/components/layout/SubmitCtaLink";
import { PRODUCT_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: "About",
  description: `Learn how ${PRODUCT_NAME} organizes open-source software, AI tools, APIs, and free online services without hype.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px" }}>
        <span className="eyebrow">ABOUT {PRODUCT_NAME.toUpperCase()}</span>
        <h1 style={{ fontSize: "clamp(34px, 5vw, 52px)", margin: "12px 0", letterSpacing: "-0.04em" }}>
          Good software shouldn&rsquo;t be <span className="gradient-text">buried in noise.</span>
        </h1>
        <p style={{ color: "var(--text-2)", fontSize: "16px", maxWidth: "700px", lineHeight: 1.65 }}>
          People discover great tools on Reddit, X, GitHub, YouTube, and newsletters—bookmark them, and forget them.
          {PRODUCT_NAME} organizes open-source and free services into one calm, verifiable directory.
        </p>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "18px", marginTop: "36px" }}>
          <article className="glass" style={{ padding: "24px", borderRadius: "16px" }}>
            <h2 style={{ fontSize: "19px", margin: "0 0 8px" }}>Search by intent, not hype</h2>
            <p style={{ color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.7 }}>
              Emerging tools with fewer stars still solve real problems. We rank by relevance, maintenance freshness, and
              metadata quality instead of letting raw GitHub star counts drown out newer projects.
            </p>
          </article>
          <article className="glass" style={{ padding: "24px", borderRadius: "16px" }}>
            <h2 style={{ fontSize: "19px", margin: "0 0 8px" }}>Contribute or explore</h2>
            <p style={{ color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.7 }}>
              Anyone can search and browse without an account. Creators and builders can sign in with Orbit to save
              collections, draw infrastructure diagrams, or submit a new project.
            </p>
            <div style={{ display: "flex", gap: "10px", marginTop: "14px", flexWrap: "wrap" }}>
              <Link href="/discover" className="btn btn-glass">Open Finds →</Link>
              <SubmitCtaLink className="btn btn-primary">Submit project ↗</SubmitCtaLink>
            </div>
          </article>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
