"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProjectCard } from "@/components/discovery/ProjectCard";
import { useAuth } from "@/components/layout/AuthProvider";
import { ShieldCheckGlyph } from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import type { CollectionItem, Project } from "@/types/discovery";

export function ProjectDetailClient({
  slug,
  initialProject,
  initialRelated,
  initialAlternatives,
}: {
  slug: string;
  initialProject?: Project | null;
  initialRelated?: Project[];
  initialAlternatives?: Project[];
}) {
  const router = useRouter();
  const { session, savedSlugs, toggleSaved, notify } = useAuth();
  const [project, setProject] = useState<Project | null>(initialProject ?? null);
  const [related, setRelated] = useState<Project[]>(initialRelated ?? []);
  const [alternatives, setAlternatives] = useState<Project[]>(initialAlternatives ?? []);
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [selectedColId, setSelectedColId] = useState("");
  const [loading, setLoading] = useState(!initialProject);
  const [notFoundErr, setNotFoundErr] = useState(false);

  useEffect(() => {
    if (!slug) return;
    if (!initialProject) setLoading(true);
    discoveryApi
      .projectBySlug(slug)
      .then((res) => {
        setProject(res.project);
        setRelated(res.related);
        setAlternatives(res.alternatives);
        void discoveryApi.recordEvent(slug, "view");
      })
      .catch(() => {
        if (!initialProject) setNotFoundErr(true);
      })
      .finally(() => setLoading(false));
  }, [slug, initialProject]);

  useEffect(() => {
    if (!session) return;
    discoveryApi
      .listCollections()
      .then((res) => {
        setCollections(res.items);
        if (res.items[0]) setSelectedColId(res.items[0].id);
      })
      .catch(() => {});
  }, [session]);

  async function addToCollection() {
    if (!project || !selectedColId) return;
    try {
      await discoveryApi.addToCollection(selectedColId, project.slug);
      notify(`Added ${project.name} to collection.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add to collection.", "error");
    }
  }

  function handleSave() {
    if (!project) return;
    if (!session) {
      router.push(`/login?next=${encodeURIComponent(`/project/${project.slug}`)}`);
      return;
    }
    void toggleSaved(project.slug);
  }

  const isSaved = project ? savedSlugs.includes(project.slug) : false;

  if (loading) {
    return (
      <div style={{ padding: "80px 0", textAlign: "center", color: "var(--text-2)" }}>
        Loading project details...
      </div>
    );
  }

  if (notFoundErr || !project) {
    return (
      <div style={{ padding: "80px 0", textAlign: "center" }}>
        <span className="eyebrow">PROJECT NOT FOUND</span>
        <h1 style={{ fontSize: "34px", margin: "10px 0 18px" }}>We couldn&rsquo;t find that tool.</h1>
        <Link className="btn btn-primary" href="/discover">
          Return to Discover
        </Link>
      </div>
    );
  }

  return (
    <>
      <section className="glass" style={{ padding: "24px", borderRadius: "18px", marginTop: "16px", display: "grid", gridTemplateColumns: "64px 1fr", gap: "20px", alignItems: "start" }}>
        <div className={`stage-emblem mark-${project.color}`} style={{ width: "58px", height: "58px", fontSize: "22px" }} aria-hidden="true">
          {project.mark}
        </div>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", fontSize: "12px", color: "var(--text-2)" }}>
            <span>{project.category}</span>
            <span>•</span>
            <span>{project.kind}</span>
            {project.verification?.repositoryVerified && (
              <span className="badge badge-success">
                <ShieldCheckGlyph className="w-3.5 h-3.5" /> Verified listing
              </span>
            )}
            {project.editorsPick && (
              <span className="badge badge-warning">
                ★ Starred pick
              </span>
            )}
          </div>

          <h1 style={{ margin: "8px 0 8px", fontSize: "34px", letterSpacing: "-0.04em" }}>{project.name}</h1>
          <p style={{ margin: 0, color: "var(--text-2)", fontSize: "14.5px", maxWidth: "680px" }}>{project.shortDescription}</p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "18px" }}>
            {project.website && (
              <a
                className="btn btn-primary"
                href={project.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onClick={() => void discoveryApi.recordEvent(project.slug, "outbound_click")}
              >
                Visit official website ↗
              </a>
            )}
            {project.repository && (
              <a
                className="btn btn-glass"
                href={project.repository}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onClick={() => void discoveryApi.recordEvent(project.slug, "outbound_click")}
              >
                View repository ↗
              </a>
            )}
            {project.documentationUrl && (
              <a className="btn btn-glass" href={project.documentationUrl} target="_blank" rel="noopener noreferrer nofollow">
                Documentation ↗
              </a>
            )}
            <button type="button" className="btn btn-glass" onClick={handleSave}>
              {isSaved ? "♥ Saved" : "♡ Save project"}
            </button>
            <Link className="btn btn-ghost" href={`/contact?project=${encodeURIComponent(project.slug)}`}>
              Report an issue
            </Link>
          </div>

          {session && collections.length > 0 && (
            <div style={{ display: "flex", gap: "8px", marginTop: "12px", alignItems: "center" }}>
              <select
                aria-label="Select collection"
                className="select-field"
                style={{ width: "220px" }}
                value={selectedColId}
                onChange={(e) => setSelectedColId(e.target.value)}
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-glass" onClick={() => void addToCollection()}>
                + Add to collection
              </button>
            </div>
          )}
        </div>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "1.4fr 0.85fr", gap: "16px", marginTop: "18px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <article className="glass" style={{ padding: "22px", borderRadius: "16px" }}>
            <span className="eyebrow">ABOUT THIS PROJECT</span>
            <h2 style={{ margin: "8px 0 10px", fontSize: "19px" }}>Overview &amp; capabilities</h2>
            <p style={{ whiteSpace: "pre-line", color: "var(--text-2)", fontSize: "13.5px", lineHeight: 1.75 }}>{project.fullDescription}</p>

            {project.features.length > 0 && (
              <>
                <h3 style={{ marginTop: "18px", fontSize: "14px" }}>Key features</h3>
                <ul style={{ margin: "8px 0 0 18px", color: "var(--text-2)", fontSize: "13px", lineHeight: 1.8 }}>
                  {[...new Set(project.features)].map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </>
            )}

            {project.useCases.length > 0 && (
              <>
                <h3 style={{ marginTop: "18px", fontSize: "14px" }}>Use cases</h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
                  {[...new Set(project.useCases)].map((u) => (
                    <span className="tag" key={u}>{u}</span>
                  ))}
                </div>
              </>
            )}
          </article>

          <article className="glass" style={{ padding: "22px", borderRadius: "16px" }}>
            <span className="eyebrow">VERIFICATION EVIDENCE</span>
            <h2 style={{ margin: "8px 0 12px", fontSize: "18px" }}>Transparency checks</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "8px" }}>
              {[
                ["Repository verified", project.verification.repositoryVerified],
                ["Official website checked", project.verification.officialWebsiteChecked],
                ["Licence checked", project.verification.licenceChecked],
                ["Maintainer verified", project.verification.maintainerOwnershipVerified],
                ["Maintenance checked", project.verification.maintenanceChecked],
              ].map(([label, ok]) => (
                <div key={String(label)} className="tag" style={{ padding: "9px 12px", display: "flex", justifyContent: "space-between", fontSize: "11.5px" }}>
                  <span>{label}</span>
                  <strong style={{ color: ok ? "var(--success)" : "var(--text-3)" }}>{ok ? "YES" : "NO"}</strong>
                </div>
              ))}
            </div>
            <p style={{ margin: "10px 0 0", fontSize: "11.5px", color: "var(--text-3)" }}>
              {project.verification.verifiedAt
                ? `Last checked: ${new Date(project.verification.verifiedAt).toLocaleDateString()}. `
                : ""}
              Verification checks metadata &amp; links only; it does not imply a security audit.
            </p>
          </article>
        </div>

        <aside className="glass" style={{ padding: "22px", borderRadius: "16px", height: "fit-content" }}>
          <span className="eyebrow">SPECIFICATIONS</span>
          <dl style={{ margin: "12px 0 16px" }}>
            {[
              ["Category", project.category],
              ["Type", project.type],
              ["Pricing", project.pricing],
              ["Licence", project.licence],
              ["Hosting", project.hosting.join(", ")],
              ["Platforms", project.platforms.join(", ")],
              ["Maintenance", project.maintenance],
              ["Source", project.source],
              ["Latest release", project.latestRelease || "Not available"],
              ["Last update", project.lastUpdatedAt ? new Date(project.lastUpdatedAt).toLocaleDateString() : "Not available"],
              ["Stars", project.metrics.stars > 0 ? project.metrics.stars.toLocaleString() : "Not available"],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "9px 0", borderBottom: "1px solid rgba(20,20,20,0.12)", fontSize: "12px" }}>
                <dt style={{ color: "var(--text-2)" }}>{k}</dt>
                <dd style={{ margin: 0, textAlign: "right", color: "var(--text)" }}>{v}</dd>
              </div>
            ))}
          </dl>

          <span className="eyebrow">TECHNOLOGIES &amp; LANGUAGES</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "10px" }}>
            {[...new Set([...project.technologies, ...project.languages, ...project.tags])].map((tag) => (
              <Link key={tag} href={`/discover?q=${encodeURIComponent(tag)}`} className="tag">
                {tag}
              </Link>
            ))}
          </div>
        </aside>
      </section>

      {alternatives.length > 0 && (
        <section style={{ marginTop: "32px" }}>
          <span className="eyebrow">ALTERNATIVES</span>
          <h2 style={{ fontSize: "20px", margin: "6px 0 14px" }}>Similar &amp; comparable projects</h2>
          <div className="project-grid">
            {alternatives.map((alt) => (
              <ProjectCard key={alt.slug} project={alt} />
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section style={{ marginTop: "32px" }}>
          <span className="eyebrow">RELATED DISCOVERIES</span>
          <h2 style={{ fontSize: "20px", margin: "6px 0 14px" }}>Pairs well with {project.name}</h2>
          <div className="project-grid">
            {related.map((rel) => (
              <ProjectCard key={rel.slug} project={rel} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
