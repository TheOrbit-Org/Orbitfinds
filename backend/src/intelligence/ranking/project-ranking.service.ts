import type { ProjectDocument } from "../../database/schemas.js";
import { detectMetricSpike } from "../core/security-guard.js";

export interface ExplainableRankingResult {
  qualityScore: number;
  popularityScore: number;
  trustScore: number;
  compositeScore: number;
  anomalyFlagged: boolean;
  factors: string[];
}

/**
 * Explainable Project Ranking Service
 * Keeps metadata completeness/quality, community popularity, and verification evidence strictly separated.
 * Applies Guardian's leave-one-out Z-score spike detector to prevent artificial traffic inflation.
 */
export class ProjectRankingService {
  static evaluate(project: ProjectDocument, recentDailyViewsSeries?: number[]): ExplainableRankingResult {
    const factors: string[] = [];

    // 1. Data quality & documentation completeness (0-40)
    let qualityScore = 10;
    if (project.shortDescription.length >= 30) qualityScore += 8;
    if (project.fullDescription.length >= 120) qualityScore += 8;
    if (project.documentationUrl) {
      qualityScore += 7;
      factors.push("Has official documentation URL");
    }
    if (project.licence && project.licence !== "Other" && project.licence !== "Unknown") {
      qualityScore += 7;
      factors.push(`SPDX licence present (${project.licence})`);
    }

    // 2. Verification & maintenance trust (0-35) — does not blindly reward stars
    let trustScore = 0;
    if (project.verification.repositoryVerified) trustScore += 10;
    if (project.verification.officialWebsiteChecked) trustScore += 9;
    if (project.verification.licenceChecked) trustScore += 6;
    if (project.verification.maintainerOwnershipVerified) trustScore += 6;
    if (project.maintenance === "Active") trustScore += 4;

    // 3. Popularity & engagement (0-25, log-scaled so 100k-star giants never bury useful niche tools)
    const starsComponent = Math.min(10, Math.log10(Math.max(10, project.metrics.stars || 10)) * 1.9);
    const savesComponent = Math.min(10, Math.log10(Math.max(10, project.metrics.saves || 10)) * 2.5);
    let popularityScore = Number((starsComponent + savesComponent).toFixed(2));

    let anomalyFlagged = false;
    if (recentDailyViewsSeries && recentDailyViewsSeries.length >= 3) {
      const spike = detectMetricSpike(recentDailyViewsSeries, 2.5);
      if (spike.isAnomaly) {
        anomalyFlagged = true;
        popularityScore = Number((popularityScore * 0.65).toFixed(2));
        factors.push(`Engagement burst dampened (z-confidence ${spike.confidence})`);
      }
    }

    const compositeScore = Number((qualityScore + trustScore + popularityScore).toFixed(2));
    return {
      qualityScore,
      popularityScore,
      trustScore,
      compositeScore,
      anomalyFlagged,
      factors,
    };
  }
}
