import type { DatabaseContext } from "../../database/mongo.js";
import type { ProjectDocument } from "../../database/schemas.js";
import { tokenizeIntelligenceText } from "../models/discovery-model.js";

export type RecommendationMode = "similar" | "alternatives" | "lightweight" | "self_hosted" | "free";

export interface RecommendedProject {
  project: ProjectDocument;
  score: number;
  reason: string;
}

/**
 * Evidence-Based Recommendation Service
 * Derives related projects and alternatives strictly from actual catalog metadata,
 * TF-IDF token overlap, category/technology alignment, and hosting/pricing traits.
 */
export class RecommendationService {
  static async recommend(
    db: DatabaseContext,
    anchor: ProjectDocument,
    mode: RecommendationMode = "similar",
    limit = 4
  ): Promise<RecommendedProject[]> {
    const candidates = await db.projects
      .find({ status: "published", slug: { $ne: anchor.slug } })
      .toArray();

    const anchorTokens = new Set(
      tokenizeIntelligenceText(
        [
          anchor.shortDescription,
          ...anchor.tags,
          ...anchor.technologies,
          ...anchor.keywords,
          ...anchor.alternativesTo,
        ].join(" ")
      )
    );
    const anchorAlt = new Set(anchor.alternativesTo.map((a) => a.toLowerCase()));
    const anchorTech = new Set(anchor.technologies.map((t) => t.toLowerCase()));

    const scored: RecommendedProject[] = [];
    for (const cand of candidates) {
      if (mode === "self_hosted" && !cand.hosting.includes("Self-hosted")) continue;
      if (mode === "free" && cand.pricing !== "Free") continue;

      let score = 0;
      const reasons: string[] = [];

      if (cand.category === anchor.category) {
        score += 24;
        reasons.push(`Same category (${cand.category})`);
      }

      const sharedAlt = cand.alternativesTo.some((a) => anchorAlt.has(a.toLowerCase()));
      if (sharedAlt) {
        score += 40;
        reasons.push("Shared alternative target");
      }

      const sharedTech = cand.technologies.filter((t) => anchorTech.has(t.toLowerCase()));
      if (sharedTech.length > 0) {
        score += sharedTech.length * 10;
        reasons.push(`Uses ${sharedTech.slice(0, 2).join(", ")}`);
      }

      const candTokens = tokenizeIntelligenceText(
        [cand.shortDescription, ...cand.tags, ...cand.technologies, ...cand.keywords].join(" ")
      );
      let overlap = 0;
      for (const t of new Set(candTokens)) {
        if (anchorTokens.has(t)) overlap++;
      }
      if (overlap > 0) {
        score += Math.min(30, overlap * 5);
      }

      if (mode === "lightweight" && /\b(lightweight|minimal|fast|rust|go|single binary|tiny)\b/i.test(`${cand.shortDescription} ${cand.tags.join(" ")}`)) {
        score += 22;
        reasons.push("Lightweight architecture");
      }

      if (score >= 24) {
        scored.push({
          project: cand,
          score,
          reason: reasons[0] || `Related ${cand.type} tool`,
        });
      }
    }

    scored.sort((a, b) => b.score - a.score || b.project.metrics.dataQualityScore - a.project.metrics.dataQualityScore);
    return scored.slice(0, limit);
  }
}
