"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { CheckGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import type { CategoryItem, HostingModel, PricingModel, ProjectType } from "@/types/discovery";

const DRAFT_KEY = "orbit_discovery_submit_draft";
const STEPS = ["Basics", "Links & Check", "Classification", "Details", "Review & Submit"] as const;

export default function DashboardSubmitPage() {
  const { notify } = useAuth();
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  const [projectName, setProjectName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [documentationUrl, setDocumentationUrl] = useState("");
  const [category, setCategory] = useState("Developer Tools");
  const [type, setType] = useState<ProjectType>("OSS");
  const [licence, setLicence] = useState("MIT");
  const [pricing, setPricing] = useState<PricingModel>("Free");
  const [hosting, setHosting] = useState<HostingModel[]>(["Self-hosted"]);
  const [platformsText, setPlatformsText] = useState("Web, Linux");
  const [technologiesText, setTechnologiesText] = useState("");
  const [languagesText, setLanguagesText] = useState("");
  const [screenshotsText, setScreenshotsText] = useState("");
  const [creatorConfirmed, setCreatorConfirmed] = useState(false);

  const [precheckStatus, setPrecheckStatus] = useState<{
    checked: boolean;
    ok: boolean;
    duplicate: { slug: string; name: string } | null;
    warnings: string[];
  } | null>(null);
  const [prechecking, setPrechecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    discoveryApi.categories().then((r) => setCategories(r.categories)).catch(() => {});
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (typeof d.projectName === "string") setProjectName(d.projectName);
        if (typeof d.shortDescription === "string") setShortDescription(d.shortDescription);
        if (typeof d.fullDescription === "string") setFullDescription(d.fullDescription);
        if (typeof d.repositoryUrl === "string") setRepositoryUrl(d.repositoryUrl);
        if (typeof d.websiteUrl === "string") setWebsiteUrl(d.websiteUrl);
        if (typeof d.documentationUrl === "string") setDocumentationUrl(d.documentationUrl);
        if (typeof d.category === "string") setCategory(d.category);
        if (typeof d.licence === "string") setLicence(d.licence);
        if (typeof d.technologiesText === "string") setTechnologiesText(d.technologiesText);
        if (typeof d.languagesText === "string") setLanguagesText(d.languagesText);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (submittedId) return;
    try {
      window.localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          projectName,
          shortDescription,
          fullDescription,
          repositoryUrl,
          websiteUrl,
          documentationUrl,
          category,
          licence,
          technologiesText,
          languagesText,
        })
      );
    } catch {}
  }, [
    submittedId,
    projectName,
    shortDescription,
    fullDescription,
    repositoryUrl,
    websiteUrl,
    documentationUrl,
    category,
    licence,
    technologiesText,
    languagesText,
  ]);

  function toggleHosting(item: HostingModel) {
    setHosting((prev) =>
      prev.includes(item) ? (prev.length > 1 ? prev.filter((x) => x !== item) : prev) : [...prev, item]
    );
  }

  async function runPrecheck() {
    setPrechecking(true);
    setError(null);
    try {
      const res = await discoveryApi.precheckSubmission({
        projectName: projectName.trim() || undefined,
        repositoryUrl: repositoryUrl.trim() || undefined,
        websiteUrl: websiteUrl.trim() || undefined,
      });
      setPrecheckStatus({ checked: true, ...res });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pre-check failed.");
    } finally {
      setPrechecking(false);
    }
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 0) {
      if (projectName.trim().length < 2) return "Project name must be at least 2 characters.";
      if (shortDescription.trim().length < 10) return "Short description must be at least 10 characters.";
      if (fullDescription.trim().length < 20) return "Full description must be at least 20 characters.";
    }
    if (currentStep === 1) {
      if (!repositoryUrl.trim() && !websiteUrl.trim()) {
        return "Provide at least an official website URL or repository URL.";
      }
      if (precheckStatus && !precheckStatus.ok) {
        return precheckStatus.warnings.join(" ") || "One or more URLs failed safety checks.";
      }
    }
    return null;
  }

  function nextStep() {
    const errMsg = validateStep(step);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setError(null);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!creatorConfirmed) {
      setError("Please confirm the accuracy of your submission details.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await discoveryApi.submitProject({
        projectName: projectName.trim(),
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        repositoryUrl: repositoryUrl.trim(),
        websiteUrl: websiteUrl.trim(),
        documentationUrl: documentationUrl.trim(),
        category,
        type,
        technologies: technologiesText.split(",").map((s) => s.trim()).filter(Boolean),
        languages: languagesText.split(",").map((s) => s.trim()).filter(Boolean),
        licence: licence.trim(),
        pricing,
        hosting,
        platforms: platformsText.split(",").map((s) => s.trim()).filter(Boolean),
        screenshots: screenshotsText.split(",").map((s) => s.trim()).filter(Boolean),
      });
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {}
      setSubmittedId(res.submission._id);
      notify("Project submitted for moderation review!", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div className="glass-strong" style={{ padding: "32px", borderRadius: "18px", maxWidth: "680px" }}>
        <span className="badge badge-success">
          <CheckGlyph className="w-3.5 h-3.5" /> Submission Received
        </span>
        <h1 style={{ fontSize: "28px", margin: "12px 0 8px" }}>Thank you for submitting {projectName}</h1>
        <p style={{ color: "var(--text-2)", fontSize: "14px", lineHeight: 1.65 }}>
          Your project has been submitted. Verification takes <strong>3–5 business days</strong> after our human
          checks. We&rsquo;ll update you soon.
        </p>
        <div style={{ display: "flex", gap: "10px", marginTop: "20px", flexWrap: "wrap" }}>
          <Link href={`/dashboard/submissions/${submittedId}`} className="btn btn-primary">
            Track submission status →
          </Link>
          <Link href="/dashboard/submissions" className="btn btn-glass">
            View all submissions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "820px" }}>
      <span className="eyebrow">SUBMIT PROJECT · AUTOSAVED DRAFT</span>
      <h1 style={{ fontSize: "28px", margin: "6px 0 4px", letterSpacing: "-0.03em" }}>Register an open-source or free project</h1>
      <p style={{ color: "var(--text-2)", fontSize: "13px", marginBottom: "20px" }}>
        Every listing goes through automated SSRF/duplicate pre-checks and human verification (3–5 business days).
      </p>

      {/* Stepper Indicator */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "20px" }}>
        {STEPS.map((label, idx) => (
          <button
            type="button"
            key={label}
            onClick={() => idx <= step && setStep(idx)}
            className={`chip ${idx === step ? "is-active" : ""}`}
            style={{ opacity: idx > step ? 0.5 : 1 }}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="glass form-stack" style={{ padding: "24px", borderRadius: "16px" }}>
        {error && <div className="alert-box">{error}</div>}

        {step === 0 && (
          <>
            <div>
              <label className="eyebrow" htmlFor="st-name" style={{ display: "block", marginBottom: "6px" }}>Project Name *</label>
              <input id="st-name" className="input-field" required value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="e.g. Hoppscotch" />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-short" style={{ display: "block", marginBottom: "6px" }}>Short Description (10–260 chars) *</label>
              <input id="st-short" className="input-field" required value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} placeholder="One concise sentence explaining what problem it solves." />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-full" style={{ display: "block", marginBottom: "6px" }}>Full Description (min 20 chars) *</label>
              <textarea id="st-full" className="textarea-field" required value={fullDescription} onChange={(e) => setFullDescription(e.target.value)} placeholder="Explain key features, deployment model, and who it helps." />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <label className="eyebrow" htmlFor="st-repo" style={{ display: "block", marginBottom: "6px" }}>Repository URL (GitHub / GitLab / Codeberg)</label>
              <input id="st-repo" type="url" className="input-field" value={repositoryUrl} onChange={(e) => setRepositoryUrl(e.target.value)} placeholder="https://github.com/org/repo" />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-web" style={{ display: "block", marginBottom: "6px" }}>Official Website URL</label>
              <input id="st-web" type="url" className="input-field" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://example.org" />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-doc" style={{ display: "block", marginBottom: "6px" }}>Documentation URL</label>
              <input id="st-doc" type="url" className="input-field" value={documentationUrl} onChange={(e) => setDocumentationUrl(e.target.value)} placeholder="https://docs.example.org" />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-glass" onClick={() => void runPrecheck()} disabled={prechecking}>
                {prechecking ? "Checking..." : "Run URL & duplicate pre-check"}
              </button>
              {precheckStatus && (
                <span className={`badge ${precheckStatus.ok && !precheckStatus.duplicate ? "badge-success" : "badge-warning"}`}>
                  {precheckStatus.duplicate
                    ? `Warning: similar listing exists (${precheckStatus.duplicate.name})`
                    : precheckStatus.ok
                      ? "URLs validated & no duplicate found"
                      : precheckStatus.warnings.join("; ")}
                </span>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label className="eyebrow" htmlFor="st-cat" style={{ display: "block", marginBottom: "6px" }}>Category *</label>
                <select id="st-cat" className="select-field" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {(categories.length ? categories : [{ name: "Developer Tools", slug: "dev" }, { name: "Artificial Intelligence", slug: "ai" }, { name: "Security", slug: "sec" }]).map((c) => (
                    <option key={c.slug} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="eyebrow" htmlFor="st-type" style={{ display: "block", marginBottom: "6px" }}>Type *</label>
                <select id="st-type" className="select-field" value={type} onChange={(e) => setType(e.target.value as ProjectType)}>
                  {["OSS", "AI", "API", "Tool", "Service", "Extension"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label className="eyebrow" htmlFor="st-lic" style={{ display: "block", marginBottom: "6px" }}>Licence *</label>
                <input id="st-lic" className="input-field" value={licence} onChange={(e) => setLicence(e.target.value)} placeholder="MIT, Apache-2.0, GPL-3.0" />
              </div>
              <div>
                <label className="eyebrow" htmlFor="st-price" style={{ display: "block", marginBottom: "6px" }}>Pricing Model *</label>
                <select id="st-price" className="select-field" value={pricing} onChange={(e) => setPricing(e.target.value as PricingModel)}>
                  {["Free", "Freemium", "Paid"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="eyebrow" style={{ display: "block", marginBottom: "6px" }}>Hosting Models</label>
              <div style={{ display: "flex", gap: "8px" }}>
                {(["Cloud", "Self-hosted", "Local"] as const).map((h) => (
                  <button type="button" key={h} className={`chip ${hosting.includes(h) ? "is-active" : ""}`} onClick={() => toggleHosting(h)}>
                    {h}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-plat" style={{ display: "block", marginBottom: "6px" }}>Supported Platforms (comma-separated)</label>
              <input id="st-plat" className="input-field" value={platformsText} onChange={(e) => setPlatformsText(e.target.value)} />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <label className="eyebrow" htmlFor="st-tech" style={{ display: "block", marginBottom: "6px" }}>Technologies (comma-separated)</label>
              <input id="st-tech" className="input-field" value={technologiesText} onChange={(e) => setTechnologiesText(e.target.value)} placeholder="Docker, PostgreSQL, REST API" />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-lang" style={{ display: "block", marginBottom: "6px" }}>Languages (comma-separated)</label>
              <input id="st-lang" className="input-field" value={languagesText} onChange={(e) => setLanguagesText(e.target.value)} placeholder="Rust, TypeScript, Go" />
            </div>
            <div>
              <label className="eyebrow" htmlFor="st-shots" style={{ display: "block", marginBottom: "6px" }}>Screenshot URLs (optional, comma-separated HTTPS)</label>
              <input id="st-shots" className="input-field" value={screenshotsText} onChange={(e) => setScreenshotsText(e.target.value)} placeholder="https://example.org/shot.png" />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className="glass" style={{ padding: "16px", borderRadius: "12px", fontSize: "13px" }}>
              <div><strong>{projectName}</strong> · {category} · {type} · {licence} · {pricing}</div>
              <p style={{ color: "var(--text-2)", margin: "6px 0" }}>{shortDescription}</p>
              <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                Website: {websiteUrl || "—"} · Repo: {repositoryUrl || "—"}
              </div>
            </div>

            <label className="consent-box">
              <input type="checkbox" checked={creatorConfirmed} onChange={(e) => setCreatorConfirmed(e.target.checked)} />
              <span>
                I confirm these links point to the official project destinations and understand human verification takes
                3–5 business days before listing publication.
              </span>
            </label>
          </>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "8px" }}>
          <button type="button" className="btn btn-glass" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            ← Back
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={nextStep}>
              Continue →
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit for verification →"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
