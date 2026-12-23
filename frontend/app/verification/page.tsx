import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";

export const metadata: Metadata = {
  title: "Verification Methodology",
  description: "Evidence-backed checks for repositories, official websites, licences, maintainer ownership, and maintenance.",
  alternates: { canonical: "/verification" },
};

export default function VerificationMethodologyPage() {
  const checks = [
    { title: "Repository verified", desc: "Confirms that the linked GitHub, GitLab, or Codeberg repository exists, is publicly accessible, and matches the declared project." },
    { title: "Official website checked", desc: "Validates the official homepage with SSRF and redirect-chain checks so outbound links never target private networks or intermediaries." },
    { title: "Licence checked", desc: "Extracts SPDX or declared licence identifiers (MIT, Apache-2.0, GPL-3.0, MPL-2.0, BSD) and clarifies Free vs Freemium vs Open-source." },
    { title: "Maintainer verified", desc: "Records evidence when a maintainer verifies ownership via repository admin OAuth or domain verification." },
    { title: "Maintenance checked", desc: "Monitors recent commits, releases, and archival flags so abandoned or archived repos are clearly flagged." },
  ];

  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px" }}>
        <span className="eyebrow">TRUST &amp; METHODOLOGY</span>
        <h1 style={{ fontSize: "clamp(34px, 5vw, 52px)", margin: "12px 0", letterSpacing: "-0.04em" }}>
          Verification <span className="gradient-text">methodology.</span>
        </h1>
        <p style={{ color: "var(--text-2)", fontSize: "15.5px", maxWidth: "700px" }}>
          Every badge on Orbit Finds records concrete evidence and timestamps. Verification never claims a security
          audit has been performed unless an actual security assessment occurred. Target review SLA: 3–5 business days.
        </p>

        <div style={{ display: "grid", gap: "12px", marginTop: "32px" }}>
          {checks.map((c) => (
            <article key={c.title} className="glass" style={{ padding: "20px", borderRadius: "14px" }}>
              <span className="eyebrow">EVIDENCE SIGNAL</span>
              <h2 style={{ fontSize: "18px", margin: "6px 0" }}>{c.title}</h2>
              <p style={{ margin: 0, color: "var(--text-2)", fontSize: "13.5px" }}>{c.desc}</p>
            </article>
          ))}
        </div>

        <div style={{ marginTop: "24px" }}>
          <Link href="/discover?verification=verified" className="btn btn-primary">
            Browse verified listings →
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
