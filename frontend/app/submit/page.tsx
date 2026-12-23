"use client";

import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { SubmitCtaLink } from "@/components/layout/SubmitCtaLink";
import { CheckGlyph, ClockGlyph, ShieldCheckGlyph } from "@/components/ui/Icons";
import { PRODUCT_NAME } from "@/lib/config";

export default function SubmitLandingPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px" }}>
        <div style={{ maxWidth: "780px" }}>
          <span className="eyebrow">CREATOR SUBMISSIONS</span>
          <h1 style={{ fontSize: "clamp(34px, 5vw, 54px)", margin: "12px 0", letterSpacing: "-0.04em", lineHeight: 1.06 }}>
            Submit your project to <span className="gradient-text">{PRODUCT_NAME}.</span>
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "16px", lineHeight: 1.65 }}>
            Built an open-source project, public API, self-hosted app, browser extension, or free tool? Register it once—we
            run automated link/licence checks and human verification before publishing.
          </p>
          <div style={{ display: "flex", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
            <SubmitCtaLink className="btn btn-primary" style={{ height: "44px", padding: "0 22px" }}>
              Submit your project today →
            </SubmitCtaLink>
            <Link href="/verification" className="btn btn-glass" style={{ height: "44px", padding: "0 22px" }}>
              What we check
            </Link>
          </div>
        </div>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginTop: "48px" }}>
          <div className="glass" style={{ padding: "22px", borderRadius: "16px" }}>
            <ShieldCheckGlyph className="w-5 h-5 text-[#FF7A18]" />
            <h2 style={{ fontSize: "17px", margin: "12px 0 8px" }}>Eligibility</h2>
            <p style={{ color: "var(--text-2)", fontSize: "13px", margin: 0 }}>
              Open-source software (any star count—no 100-star gate), free APIs, self-hosted apps, and genuinely free
              tools with clear documentation and working official links.
            </p>
          </div>
          <div className="glass" style={{ padding: "22px", borderRadius: "16px" }}>
            <ClockGlyph className="w-5 h-5 text-[#8B5CF6]" />
            <h2 style={{ fontSize: "17px", margin: "12px 0 8px" }}>3–5 Business Day Review</h2>
            <p style={{ color: "var(--text-2)", fontSize: "13px", margin: 0 }}>
              Verification takes 3–5 business days after human checks. Every submission receives status updates and
              reviewer notes inside your Dashboard.
            </p>
          </div>
          <div className="glass" style={{ padding: "22px", borderRadius: "16px" }}>
            <CheckGlyph className="w-5 h-5 text-[#3DDC84]" />
            <h2 style={{ fontSize: "17px", margin: "12px 0 8px" }}>Transparent Statuses</h2>
            <p style={{ color: "var(--text-2)", fontSize: "13px", margin: 0 }}>
              Track every stage: <strong>Submitted</strong> → <strong>Under review</strong> →{" "}
              <strong>Additional information required</strong> → <strong>Approved</strong> or <strong>Rejected</strong>.
            </p>
          </div>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginTop: "24px" }}>
          <div className="glass" style={{ padding: "24px", borderRadius: "16px" }}>
            <span className="eyebrow">SUBMISSION CHECKLIST</span>
            <h2 style={{ fontSize: "19px", margin: "8px 0 14px" }}>Submission requirements</h2>
            <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "10px", color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.55 }}>
              <li>
                <strong style={{ color: "var(--text)" }}>Project identity:</strong> Project name (2–120 chars), concise
                summary (10–260 chars), and full description (20+ chars).
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Working official links:</strong> At least one public GitHub,
                GitLab, or Codeberg repository URL or official website URL (plus optional documentation URL).
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Classification &amp; stack:</strong> Primary category, project
                type (<code style={{ color: "var(--text)" }}>OSS</code>, <code style={{ color: "var(--text)" }}>AI</code>,{" "}
                <code style={{ color: "var(--text)" }}>API</code>, <code style={{ color: "var(--text)" }}>Tool</code>,{" "}
                <code style={{ color: "var(--text)" }}>Service</code>, or{" "}
                <code style={{ color: "var(--text)" }}>Extension</code>), languages, technologies, and platforms.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Accurate licence &amp; pricing:</strong> Clear licence (e.g.{" "}
                <code style={{ color: "var(--text)" }}>MIT</code>,{" "}
                <code style={{ color: "var(--text)" }}>Apache-2.0</code>,{" "}
                <code style={{ color: "var(--text)" }}>GPL-3.0</code>, or proprietary), pricing model (
                <code style={{ color: "var(--text)" }}>Free</code>,{" "}
                <code style={{ color: "var(--text)" }}>Freemium</code>, or{" "}
                <code style={{ color: "var(--text)" }}>Paid</code>), and hosting support.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>No star minimum:</strong> Emerging tools and genuinely free
                services qualify without a 50-star or 100-star threshold.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Orbit account &amp; confirmation:</strong> Sign in with Orbit
                to run the 5-step wizard with live URL/duplicate pre-checks and confirm accuracy before submitting.
              </li>
            </ul>
          </div>

          <div className="glass" style={{ padding: "24px", borderRadius: "16px" }}>
            <span className="eyebrow">TRUST &amp; SAFETY PIPELINE</span>
            <h2 style={{ fontSize: "19px", margin: "8px 0 14px" }}>Verification &amp; approval checks</h2>
            <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "10px", color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.55 }}>
              <li>
                <strong style={{ color: "var(--text)" }}>Candidate &amp; spam filtering:</strong> Verifies real software,
                API, or tool listings and rejects blog posts, tutorials, or placeholder submissions.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>URL &amp; SSRF safety validation:</strong> Checks repository,
                website, and docs links to block dead endpoints, embedded credentials, private IPs, and unsafe redirects.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Repository &amp; release verification:</strong> Confirms live
                repository metadata, latest release tags, commit activity, and archived status via official forge APIs.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Licence &amp; pricing clarity:</strong> Cross-checks SPDX
                licences against repo/site records and separates <em>Open source</em>, <em>Source available</em>,{" "}
                <em>Free tier</em>, and <em>Paid</em> models.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Duplicate &amp; conflict detection:</strong> Prevents
                duplicate canonical URLs and flags conflicting metadata before listing changes go live.
              </li>
              <li>
                <strong style={{ color: "var(--text)" }}>Human moderation (3–5 business days):</strong> Reviewed through{" "}
                <strong style={{ color: "var(--text)" }}>Submitted</strong> →{" "}
                <strong style={{ color: "var(--text)" }}>Under review</strong> →{" "}
                <strong style={{ color: "var(--text)" }}>Additional info</strong> →{" "}
                <strong style={{ color: "var(--text)" }}>Approved / Rejected</strong>.{" "}
                <Link href="/verification" style={{ color: "var(--accent-from)" }}>
                  Full methodology →
                </Link>
              </li>
            </ul>
          </div>
        </section>

        <section className="glass-strong" style={{ marginTop: "32px", padding: "28px", borderRadius: "18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: "20px" }}>Ready to submit?</h3>
            <p style={{ margin: 0, color: "var(--text-2)", fontSize: "13px" }}>
              Sign in with Orbit to open the 5-step submission wizard with live URL &amp; duplicate pre-checks.
            </p>
          </div>
          <SubmitCtaLink className="btn btn-primary">
            Open submission form →
          </SubmitCtaLink>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
