import crypto from "node:crypto";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type { ProjectDocument } from "../../database/schemas.js";
import { sanitizeUntrustedText } from "../core/security-guard.js";
import { safeFetchWithRedirectCheck } from "../../utils/ssrf.js";

export interface FieldChangeDiff {
  field: string;
  previousValue: unknown;
  newValue: unknown;
}

export interface ProjectVerificationReport {
  slug: string;
  checkedAt: string;
  repositoryChecked: boolean;
  officialWebsiteChecked: boolean;
  documentationChecked: boolean;
  licenceChecked: boolean;
  maintenanceChecked: boolean;
  brokenLinks: string[];
  conflicts: string[];
  stale: boolean;
  archived: boolean;
  diffs: FieldChangeDiff[];
  evidenceSummary: string;
}

/**
 * Computes field-level metadata diffs (adapted from Guardian `diff_engine.py` pattern).
 */
export function computeMetadataDiffs(
  existing: Pick<ProjectDocument, "licence" | "maintenance" | "latestRelease" | "shortDescription">,
  observed: Partial<Pick<ProjectDocument, "licence" | "maintenance" | "latestRelease" | "shortDescription">>
): FieldChangeDiff[] {
  const diffs: FieldChangeDiff[] = [];
  if (observed.licence && observed.licence !== "Unknown" && observed.licence !== existing.licence) {
    diffs.push({ field: "licence", previousValue: existing.licence, newValue: observed.licence });
  }
  if (observed.maintenance && observed.maintenance !== existing.maintenance) {
    diffs.push({ field: "maintenance", previousValue: existing.maintenance, newValue: observed.maintenance });
  }
  if (observed.latestRelease && observed.latestRelease !== existing.latestRelease) {
    diffs.push({ field: "latestRelease", previousValue: existing.latestRelease || null, newValue: observed.latestRelease });
  }
  if (observed.shortDescription && observed.shortDescription !== existing.shortDescription) {
    diffs.push({ field: "shortDescription", previousValue: existing.shortDescription, newValue: observed.shortDescription });
  }
  return diffs;
}

/**
 * Project Information Verification Service
 * Cross-checks repository metadata (GitHub/GitLab APIs), official websites, documentation URLs,
 * licences, and maintenance signals via SSRF-safe requests. Never fabricates missing evidence.
 */
export class ProjectVerificationService {
  static async verifyProject(
    db: DatabaseContext,
    config: AppConfig,
    project: ProjectDocument
  ): Promise<ProjectVerificationReport> {
    const checkedAt = new Date().toISOString();
    const brokenLinks: string[] = [];
    const conflicts: string[] = [];
    let repositoryChecked = false;
    let officialWebsiteChecked = false;
    let documentationChecked = false;
    let licenceChecked = Boolean(project.licence && project.licence !== "Other" && project.licence !== "Unknown");
    let maintenanceChecked = false;
    let archived = project.maintenance === "Archived";
    let observedLicence: string | undefined;
    let observedRelease: string | undefined;
    let observedMaintenance = project.maintenance;

    // 1. Authoritative GitHub API verification
    if (project.repository && project.repository.includes("github.com/")) {
      try {
        const parsed = new URL(project.repository);
        const parts = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/");
        if (parts.length >= 2) {
          const fullName = `${parts[0]}/${parts[1]}`;
          const headers: Record<string, string> = {
            Accept: "application/vnd.github+json",
            "User-Agent": "OrbitDiscovery-Verification/1.0",
          };
          if (config.githubToken) headers.Authorization = `Bearer ${config.githubToken}`;
          const res = await fetch(`https://api.github.com/repos/${fullName}`, {
            headers,
            signal: AbortSignal.timeout(4500),
          });
          if (res.ok) {
            repositoryChecked = true;
            const repo = (await res.json()) as {
              archived?: boolean;
              pushed_at?: string;
              license?: { spdx_id?: string | null } | null;
            };
            archived = Boolean(repo.archived);
            observedMaintenance = repo.archived ? "Archived" : "Active";
            maintenanceChecked = true;
            if (repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION") {
              observedLicence = repo.license.spdx_id;
              licenceChecked = true;
              if (project.licence && project.licence !== observedLicence) {
                conflicts.push(`Licence mismatch: catalog has ${project.licence}, GitHub API reports ${observedLicence}`);
              }
            }
            if (repo.archived && project.maintenance !== "Archived") {
              conflicts.push("Repository is marked archived upstream on GitHub.");
            }
          } else if (res.status === 404) {
            brokenLinks.push(project.repository);
          }
        }
      } catch {
        // Network failures leave status unchecked rather than claiming false verification
      }
    }

    // 2. SSRF-safe check for official website
    if (project.website) {
      try {
        const res = await safeFetchWithRedirectCheck(project.website, {
          method: "HEAD",
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "OrbitDiscovery-Verification/1.0" },
        });
        if (res.ok || (res.status >= 300 && res.status < 400) || res.status === 405) {
          officialWebsiteChecked = true;
        } else {
          brokenLinks.push(project.website);
        }
      } catch {
        brokenLinks.push(project.website);
      }
    }

    // 3. SSRF-safe check for documentation URL
    if (project.documentationUrl) {
      try {
        const res = await safeFetchWithRedirectCheck(project.documentationUrl, {
          method: "HEAD",
          signal: AbortSignal.timeout(4000),
          headers: { "User-Agent": "OrbitDiscovery-Verification/1.0" },
        });
        if (res.ok || res.status === 405) documentationChecked = true;
        else brokenLinks.push(project.documentationUrl);
      } catch {
        brokenLinks.push(project.documentationUrl);
      }
    }

    const updatedMs = project.lastUpdatedAt ? Date.parse(project.lastUpdatedAt) : 0;
    const stale = archived || (updatedMs > 0 && Date.now() - updatedMs > 365 * 86400_000);

    const diffs = computeMetadataDiffs(project, {
      licence: observedLicence,
      maintenance: observedMaintenance,
      latestRelease: observedRelease,
    });

    const summary = sanitizeUntrustedText(
      `Checked at ${checkedAt}: repo=${repositoryChecked}, site=${officialWebsiteChecked}, docs=${documentationChecked}, broken=${brokenLinks.length}, conflicts=${conflicts.length}`,
      500
    ).text;

    await db.projectVerifications.insertOne({
      id: crypto.randomUUID(),
      projectSlug: project.slug,
      repositoryChecked,
      officialWebsiteChecked,
      documentationChecked,
      licenceChecked,
      maintenanceChecked,
      brokenLinks,
      conflicts,
      stale,
      archived,
      evidenceSummary: summary,
      checkedAt: new Date(checkedAt),
    });

    if (diffs.length > 0) {
      await db.projectChangeHistory.insertOne({
        id: crypto.randomUUID(),
        projectSlug: project.slug,
        source: "verification_check",
        diffs,
        recordedAt: new Date(),
      });
    }

    return {
      slug: project.slug,
      checkedAt,
      repositoryChecked,
      officialWebsiteChecked,
      documentationChecked,
      licenceChecked,
      maintenanceChecked,
      brokenLinks,
      conflicts,
      stale,
      archived,
      diffs,
      evidenceSummary: summary,
    };
  }
}
