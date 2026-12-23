"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { discoveryApi } from "@/lib/api";

function ContactContent() {
  const searchParams = useSearchParams();
  const { notify } = useAuth();
  const initialProject = searchParams.get("project") || "";

  const [projectSlug, setProjectSlug] = useState(initialProject);
  const [kind, setKind] = useState<"incorrect_listing" | "abandoned" | "broken_link" | "contact">(
    initialProject ? "incorrect_listing" : "contact"
  );
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(initialProject ? `Issue with listing: ${initialProject}` : "");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await discoveryApi.submitReport({
        projectSlug: projectSlug.trim() || undefined,
        kind,
        email: email.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubmitted(true);
      notify("Report received by the moderation team.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mkt-container" style={{ padding: "56px 24px 80px", maxWidth: "740px" }}>
      <span className="eyebrow">CONTACT &amp; LISTING REPORTS</span>
      <h1 style={{ fontSize: "38px", margin: "10px 0 8px", letterSpacing: "-0.04em" }}>
        Contact or report a listing
      </h1>
      <p style={{ color: "var(--text-2)", marginBottom: "24px" }}>
        Flag broken links, licence changes, abandoned repositories, or reach the Orbit Finds maintainers. For any
        enquiries or help, email{" "}
        <a href="mailto:admin@theorbit.in" style={{ textDecoration: "underline", fontWeight: 600, color: "var(--text)" }}>
          admin@theorbit.in
        </a>
        .
      </p>

      {submitted ? (
        <div className="glass alert-success" style={{ padding: "24px", borderRadius: "16px" }}>
          <h2 style={{ margin: "0 0 6px", fontSize: "18px" }}>Thank you — report logged</h2>
          <p style={{ margin: 0 }}>Our moderation team has received your report in MongoDB and will review it shortly.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass form-stack" style={{ padding: "26px", borderRadius: "16px" }}>
          {error && <div className="alert-box">{error}</div>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
            <div>
              <label className="eyebrow" htmlFor="rep-kind" style={{ display: "block", marginBottom: "6px" }}>Topic</label>
              <select id="rep-kind" className="select-field" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                <option value="incorrect_listing">Incorrect listing metadata</option>
                <option value="abandoned">Abandoned / archived project</option>
                <option value="broken_link">Broken website or repo link</option>
                <option value="contact">General contact</option>
              </select>
            </div>
            <div>
              <label className="eyebrow" htmlFor="rep-slug" style={{ display: "block", marginBottom: "6px" }}>Project Slug (optional)</label>
              <input id="rep-slug" className="input-field" value={projectSlug} onChange={(e) => setProjectSlug(e.target.value)} placeholder="e.g. ollama" />
            </div>
          </div>

          <div>
            <label className="eyebrow" htmlFor="rep-email" style={{ display: "block", marginBottom: "6px" }}>Reply Email (optional)</label>
            <input id="rep-email" type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" />
          </div>

          <div>
            <label className="eyebrow" htmlFor="rep-subj" style={{ display: "block", marginBottom: "6px" }}>Subject *</label>
            <input id="rep-subj" required minLength={3} className="input-field" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Summary of the issue or inquiry" />
          </div>

          <div>
            <label className="eyebrow" htmlFor="rep-msg" style={{ display: "block", marginBottom: "6px" }}>Details *</label>
            <textarea id="rep-msg" required minLength={10} className="textarea-field" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe what needs to be updated or fixed..." />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Sending..." : "Send report →"}
          </button>
        </form>
      )}
    </main>
  );
}

export default function ContactPage() {
  return (
    <div>
      <MarketingNavbar />
      <Suspense fallback={<div className="mkt-container" style={{ padding: "60px 24px" }}>Loading contact form...</div>}>
        <ContactContent />
      </Suspense>
      <MarketingFooter />
    </div>
  );
}
