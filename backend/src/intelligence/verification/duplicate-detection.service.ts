import type { DatabaseContext } from "../../database/mongo.js";
import type { ProjectDocument } from "../../database/schemas.js";
import { normalizeUrlKey, slugify } from "../../utils/slug.js";

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: "repository_url" | "website_url" | "slug";
  existingProject?: ProjectDocument;
}

/**
 * Canonical Duplicate Detection Service
 * Matches normalized repository URLs, canonical website URLs, and slug keys
 * so multi-source connectors never insert duplicate catalogue entries.
 */
export class DuplicateDetectionService {
  static async findDuplicate(
    db: DatabaseContext,
    input: { name: string; repositoryUrl?: string; websiteUrl?: string }
  ): Promise<DuplicateCheckResult> {
    const normRepo = normalizeUrlKey(input.repositoryUrl);
    const normWeb = normalizeUrlKey(input.websiteUrl);
    const candidateSlug = slugify(input.name);

    const clauses: Array<Record<string, unknown>> = [];
    if (normRepo) clauses.push({ normalizedRepoKey: normRepo });
    if (normWeb) clauses.push({ normalizedWebsiteKey: normWeb });
    if (candidateSlug) clauses.push({ slug: candidateSlug });

    if (clauses.length === 0) {
      return { isDuplicate: false };
    }

    const existing = await db.projects.findOne({ $or: clauses });
    if (!existing) {
      return { isDuplicate: false };
    }

    let reason: DuplicateCheckResult["reason"] = "slug";
    if (normRepo && existing.normalizedRepoKey === normRepo) reason = "repository_url";
    else if (normWeb && existing.normalizedWebsiteKey === normWeb) reason = "website_url";

    return {
      isDuplicate: true,
      reason,
      existingProject: existing,
    };
  }
}
