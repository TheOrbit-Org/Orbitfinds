import type { Filter } from "mongodb";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";
import type { ProjectDocument } from "../../database/schemas.js";
import { queryExternalSearchFallback, type ExternalSearchResult } from "../../integrations/external-search.js";
import type { ParsedSearchIntent } from "../../integrations/llm-search.js";
import { getDiscoveryModel } from "../../intelligence/models/discovery-model.js";
import { FieldWeightedBm25Index, reciprocalRankFusion } from "../../intelligence/search/bm25-engine.js";
import { QueryUnderstandingService } from "../../intelligence/search/query-understanding.service.js";
import { fuzzyTokenScore } from "../../utils/levenshtein.js";
import { normalizeUrlKey } from "../../utils/slug.js";
import { parsePagination, toPaginatedResult, type PaginatedResult } from "../../utils/pagination.js";

export interface SearchQueryInput {
  q?: string;
  type?: string;
  category?: string;
  technology?: string;
  language?: string;
  licence?: string;
  pricing?: string;
  hosting?: string;
  platform?: string;
  maintenance?: string;
  source?: string;
  verification?: string;
  sort?: string;
  live?: string | boolean;
  page?: number | string;
  limit?: number | string;
}

export interface SearchProjectResult extends ProjectDocument {
  relevanceScore?: number;
  matchReasons?: string[];
}

export interface UniversalSearchResponse extends PaginatedResult<SearchProjectResult> {
  query: string;
  mode: "exact" | "keyword" | "typo" | "intent" | "category" | "technology" | "browse";
  intent: ParsedSearchIntent | null;
  externalResults: ExternalSearchResult[];
}

function buildMetadataFilter(input: SearchQueryInput): Filter<ProjectDocument> {
  const filter: Filter<ProjectDocument> = { status: "published" };

  if (input.type && input.type !== "All") {
    filter.type = input.type as ProjectDocument["type"];
  }
  if (input.category && input.category !== "All tools" && input.category !== "All") {
    filter.$or = [
      { category: input.category },
      { categories: input.category },
    ];
  }
  if (input.technology) {
    filter.technologies = { $regex: new RegExp(`^${escapeRegex(input.technology)}$`, "i") };
  }
  if (input.language) {
    filter.languages = { $regex: new RegExp(`^${escapeRegex(input.language)}$`, "i") };
  }
  if (input.licence) {
    if (input.licence === "Other") {
      filter.licence = { $nin: ["MIT", "Apache-2.0", "GPL-3.0", "MPL-2.0", "BSD-2-Clause", "BSD-3-Clause"] };
    } else if (input.licence === "Apache") {
      filter.licence = { $regex: /^Apache/i };
    } else if (input.licence === "GPL") {
      filter.licence = { $regex: /GPL/i };
    } else {
      filter.licence = { $regex: new RegExp(escapeRegex(input.licence), "i") };
    }
  }
  if (input.pricing) {
    filter.pricing = input.pricing as ProjectDocument["pricing"];
  }
  if (input.hosting) {
    filter.hosting = input.hosting as ProjectDocument["hosting"][number];
  }
  if (input.platform) {
    filter.platforms = { $regex: new RegExp(`^${escapeRegex(input.platform)}$`, "i") };
  }
  if (input.maintenance) {
    filter.maintenance = input.maintenance as ProjectDocument["maintenance"];
  }
  if (input.source) {
    filter.source = input.source as ProjectDocument["source"];
  }
  if (input.verification) {
    if (input.verification === "verified") {
      filter["verification.repositoryVerified"] = true;
      filter["verification.officialWebsiteChecked"] = true;
    } else if (input.verification === "repository_verified") {
      filter["verification.repositoryVerified"] = true;
    } else if (input.verification === "website_checked") {
      filter["verification.officialWebsiteChecked"] = true;
    } else if (input.verification === "licence_checked") {
      filter["verification.licenceChecked"] = true;
    } else if (input.verification === "maintainer_verified") {
      filter["verification.maintainerOwnershipVerified"] = true;
    }
  }

  return filter;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function computeQualityAndVerificationBoost(p: ProjectDocument): number {
  let boost = (p.metrics.dataQualityScore || 70) * 0.12;
  if (p.verification.repositoryVerified) boost += 4;
  if (p.verification.officialWebsiteChecked) boost += 3;
  if (p.verification.licenceChecked) boost += 2;
  if (p.verification.maintainerOwnershipVerified) boost += 3;
  if (p.maintenance === "Active") boost += 4;
  else if (p.maintenance === "Recently updated") boost += 2;
  boost += Math.min(8, Math.log10(Math.max(10, p.metrics.stars || 10)) * 1.4);
  return boost;
}

function tokenizeWords(text: string): string[] {
  const lower = text.toLowerCase();
  const raw = lower.replace(/[^a-z0-9+.#-]+/g, " ").split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const token of raw) {
    out.push(token);
    if (token.includes("-") || token.includes(".")) {
      for (const part of token.split(/[-.]+/)) {
        if (part.length >= 2) out.push(part);
      }
    }
  }
  return out;
}

function normalizeStem(word: string): string {
  const w = word.toLowerCase();
  if (w === "postgres" || w === "kubernetes" || w.endsWith("ss") || w.length < 4) {
    return w;
  }
  if (w.endsWith("ies") && w.length > 5) {
    return `${w.slice(0, -3)}y`;
  }
  if (w.endsWith("s")) {
    return w.slice(0, -1);
  }
  return w;
}

function matchesFieldToken(words: Set<string>, stems: Set<string>, rawText: string, token: string): boolean {
  const stem = normalizeStem(token);
  if (words.has(token) || stems.has(stem)) {
    return true;
  }
  if (token.length <= 3) {
    return false;
  }
  for (const w of words) {
    if (w.startsWith(token) || (token.length >= 5 && w.length >= 4 && token.startsWith(w))) {
      return true;
    }
  }
  return token.length >= 5 && rawText.includes(token);
}

function buildCompoundTokens(tokens: string[]): string[] {
  const compounds: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    const joined = `${tokens[i]}${tokens[i + 1]}`.replace(/[^a-z0-9]/g, "");
    if (joined.length >= 5) {
      compounds.push(joined);
      const stem = normalizeStem(joined);
      if (stem !== joined) compounds.push(stem);
    }
  }
  return [...new Set(compounds)];
}

function scoreProjectAgainstQuery(
  project: ProjectDocument,
  rawQuery: string,
  intent: ParsedSearchIntent | null
): { score: number; modeHint: "exact" | "keyword" | "typo" | "intent" | "category" | "technology"; reasons: string[] } {
  const q = rawQuery.trim().toLowerCase();
  const reasons: string[] = [];
  let score = 0;
  let subjectScore = 0;
  let modeHint: "exact" | "keyword" | "typo" | "intent" | "category" | "technology" = "keyword";

  const nameLower = project.name.toLowerCase();
  const slugLower = project.slug.toLowerCase();
  const shortLower = project.shortDescription.toLowerCase();
  const fullLower = project.fullDescription.toLowerCase();
  const repoLower = (project.repositoryName || project.repository || "").toLowerCase();
  const altLower = project.alternativesTo.map((a) => a.toLowerCase());
  const techLower = project.technologies.map((t) => t.toLowerCase());
  const langLower = project.languages.map((l) => l.toLowerCase());
  const tagLower = project.tags.map((t) => t.toLowerCase());
  const kwLower = project.keywords.map((k) => k.toLowerCase());
  const useLower = project.useCases.map((u) => u.toLowerCase());
  const catLower = [project.category, ...project.categories].map((c) => c.toLowerCase());

  const nameWords = new Set(tokenizeWords(nameLower));
  const tagKwText = [...tagLower, ...kwLower].join(" ");
  const tagKwWords = new Set(tokenizeWords(tagKwText));
  const techLangText = [...techLower, ...langLower].join(" ");
  const techLangWords = new Set(tokenizeWords(techLangText));
  const shortUseText = `${shortLower} ${useLower.join(" ")}`;
  const shortUseWords = new Set(tokenizeWords(shortUseText));
  const fullWords = new Set(tokenizeWords(fullLower));
  const catWords = new Set(tokenizeWords(catLower.join(" ")));

  const nameStems = new Set([...nameWords].map(normalizeStem));
  const tagKwStems = new Set([...tagKwWords].map(normalizeStem));
  const techLangStems = new Set([...techLangWords].map(normalizeStem));
  const shortUseStems = new Set([...shortUseWords].map(normalizeStem));
  const fullStems = new Set([...fullWords].map(normalizeStem));
  const catStems = new Set([...catWords].map(normalizeStem));

  if (nameLower === q || slugLower === q) {
    subjectScore += 240;
    modeHint = "exact";
    reasons.push("Exact project name match");
  } else if (nameLower.startsWith(q)) {
    subjectScore += 140;
    modeHint = "exact";
    reasons.push("Project name prefix match");
  } else if (q.length >= 4 && nameLower.includes(q)) {
    subjectScore += 95;
    reasons.push("Project name match");
  }

  if (catLower.some((c) => c === q)) {
    subjectScore += 90;
    modeHint = "category";
    reasons.push("Exact category match");
  }
  if (techLower.some((t) => t === q) || langLower.some((l) => l === q)) {
    subjectScore += 95;
    modeHint = "technology";
    reasons.push("Technology match");
  }

  if (altLower.some((a) => a === q || (a.length >= 3 && q.includes(a)))) {
    subjectScore += 90;
    reasons.push("Alternative match");
  }

  if (q.length >= 4 && (kwLower.includes(q) || tagLower.includes(q))) {
    subjectScore += 42;
    reasons.push("Exact keyword match");
  }
  if (q.length >= 4 && shortLower.includes(q)) {
    subjectScore += 55;
    reasons.push("Short description match");
  }
  if (q.length >= 5 && (fullLower.includes(q) || useLower.some((u) => u.includes(q)))) {
    subjectScore += 36;
    reasons.push("Description or use-case match");
  }
  if (q.length >= 4 && repoLower.includes(q)) {
    subjectScore += 30;
    reasons.push("Repository match");
  }

  const rawTokens = tokenizeWords(q).filter((t) => t.length >= 2);
  const topicTokens = (intent?.keywords?.length ? intent.keywords : rawTokens)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2);
  const uniqueTopicTokens = [...new Set(topicTokens)];
  const compoundForms = buildCompoundTokens(uniqueTopicTokens);

  const candidateVocab = [
    ...nameLower.split(/\s+/),
    ...techLower,
    ...langLower,
    ...tagLower,
    ...kwLower,
    ...catLower.flatMap((c) => c.split(/\s+/)),
    ...altLower,
  ].filter(Boolean);

  let compoundMatched = false;
  for (const comp of compoundForms) {
    if (
      matchesFieldToken(nameWords, nameStems, nameLower, comp) ||
      matchesFieldToken(tagKwWords, tagKwStems, tagKwText, comp) ||
      matchesFieldToken(shortUseWords, shortUseStems, shortUseText, comp) ||
      matchesFieldToken(fullWords, fullStems, fullLower, comp)
    ) {
      subjectScore += 115;
      compoundMatched = true;
      reasons.push(`Matched '${comp}'`);
    }
  }

  let typoMatchCount = 0;
  let tokenHits = 0;

  for (const tok of uniqueTopicTokens) {
    let tokenBest = 0;
    if (matchesFieldToken(nameWords, nameStems, nameLower, tok)) {
      tokenBest = Math.max(tokenBest, 52);
    }
    if (matchesFieldToken(tagKwWords, tagKwStems, tagKwText, tok)) {
      tokenBest = Math.max(tokenBest, 44);
    }
    if (matchesFieldToken(techLangWords, techLangStems, techLangText, tok)) {
      tokenBest = Math.max(tokenBest, 40);
    }
    if (matchesFieldToken(catWords, catStems, catLower.join(" "), tok)) {
      tokenBest = Math.max(tokenBest, 34);
    }
    if (matchesFieldToken(shortUseWords, shortUseStems, shortUseText, tok)) {
      tokenBest = Math.max(tokenBest, 30);
    }
    if (matchesFieldToken(fullWords, fullStems, fullLower, tok)) {
      tokenBest = Math.max(tokenBest, 18);
    }

    if (tokenBest === 0 && tok.length >= 4) {
      let bestFuzzy = 0;
      for (const word of candidateVocab) {
        const f = fuzzyTokenScore(tok, word);
        if (f > bestFuzzy) bestFuzzy = f;
      }
      if (bestFuzzy >= 0.62) {
        tokenBest = Math.round(bestFuzzy * 48);
        typoMatchCount++;
      }
    }

    if (tokenBest > 0) {
      tokenHits++;
      subjectScore += tokenBest;
    }
  }

  // Also check if alternativeTo matched directly
  let altIntentMatched = false;
  if (intent?.alternativeTo) {
    const altTarget = intent.alternativeTo.toLowerCase();
    if (altLower.some((a) => a.includes(altTarget) || fuzzyTokenScore(altTarget, a) >= 0.7)) {
      subjectScore += 85;
      altIntentMatched = true;
      reasons.push(`Alternative to ${intent.alternativeTo}`);
    }
  }

  // Critical relevance gate: if the query specifies subject/topic terms, NEVER return unrelated
  // projects purely because they share an attribute like pricing="Free" or quality score.
  if (uniqueTopicTokens.length > 0 && subjectScore === 0 && !altIntentMatched) {
    return { score: 0, modeHint: "keyword", reasons: [] };
  }

  score = subjectScore;

  if (uniqueTopicTokens.length > 1) {
    if (compoundMatched || tokenHits === uniqueTopicTokens.length) {
      score += 45;
      reasons.push("All query terms matched");
    } else if (tokenHits === 1 && !compoundMatched && !altIntentMatched && score < 50) {
      // Partial weak hit on multi-word query shouldn't outrank or clutter results
      score *= 0.4;
    }
  }

  if (typoMatchCount > 0 && modeHint === "keyword") {
    modeHint = "typo";
    reasons.push("Typo-tolerant match");
  }

  if (intent) {
    let intentBoosts = 0;
    if (intent.category && project.categories.concat(project.category).includes(intent.category)) {
      score += 28;
      intentBoosts++;
      reasons.push(`Matches intent category: ${intent.category}`);
    }
    if (intent.pricing && project.pricing === intent.pricing) {
      score += 18;
      intentBoosts++;
    }
    if (intent.hosting && project.hosting.includes(intent.hosting)) {
      score += 26;
      intentBoosts++;
      reasons.push(`Supports ${intent.hosting}`);
    }
    if (intent.type && project.type === intent.type) {
      score += 16;
      intentBoosts++;
    }
    if (altIntentMatched) {
      intentBoosts++;
    }
    for (const tech of intent.technologies) {
      const tl = tech.toLowerCase();
      if (techLower.includes(tl) || langLower.includes(tl) || project.platforms.some((p) => p.toLowerCase() === tl)) {
        score += 26;
        intentBoosts++;
      }
    }
    if (intentBoosts > 0 && modeHint !== "exact") {
      modeHint = "intent";
    }
  }

  // Trained TF-IDF semantic similarity boost from `orbit-discovery-slm-v1`
  const semanticSim = getDiscoveryModel().scoreSemanticSimilarity(
    rawQuery,
    `${project.name} ${project.shortDescription} ${project.tags.join(" ")} ${project.keywords.join(" ")} ${project.technologies.join(" ")} ${project.useCases.join(" ")}`
  );
  if (semanticSim > 0.05) {
    score += semanticSim * 38;
    if (semanticSim >= 0.25) reasons.push("AI semantic match");
  }

  if (score > 0) {
    if (project.editorsPick) {
      score += 22;
      reasons.push("Starred listing");
    }
    score += computeQualityAndVerificationBoost(project);
  }

  return { score, modeHint, reasons: [...new Set(reasons)] };
}

interface CachedSearchIndex {
  loadedAt: number;
  docs: ProjectDocument[];
  bySlug: Map<string, ProjectDocument>;
  bm25: FieldWeightedBm25Index;
}

const INDEX_CACHE_TTL_MS = 60_000;
const searchIndexCache = new WeakMap<object, CachedSearchIndex>();

async function getOrBuildSearchIndex(db: DatabaseContext, config: AppConfig): Promise<CachedSearchIndex> {
  const cached = searchIndexCache.get(db.catalogDb);
  // In tests, always refresh quickly if TTL expired or db contents changed; in prod, 60s TTL keeps warm latency < 5ms.
  if (cached && config.nodeEnv !== "test" && Date.now() - cached.loadedAt < INDEX_CACHE_TTL_MS) {
    return cached;
  }
  const docs = await db.projects.find({ status: "published" }).toArray();
  const bySlug = new Map(docs.map((d) => [d.slug, d]));
  const bm25 = new FieldWeightedBm25Index(
    docs.map((p) => ({
      id: p.slug,
      name: p.name,
      aliases: p.keywords.slice(0, 12),
      alternativeTo: p.alternativesTo,
      tags: p.tags,
      keywords: p.keywords,
      category: p.category,
      description: `${p.shortDescription} ${p.fullDescription}`,
    }))
  );
  const entry: CachedSearchIndex = { loadedAt: Date.now(), docs, bySlug, bm25 };
  searchIndexCache.set(db.catalogDb, entry);
  return entry;
}

function matchesMetadataInMemory(p: ProjectDocument, input: SearchQueryInput): boolean {
  if (input.type && input.type !== "All" && p.type !== input.type) return false;
  if (input.category && input.category !== "All tools" && input.category !== "All") {
    if (p.category !== input.category && !p.categories.includes(input.category)) return false;
  }
  if (input.technology && !p.technologies.some((t) => t.toLowerCase() === input.technology!.toLowerCase())) return false;
  if (input.language && !p.languages.some((l) => l.toLowerCase() === input.language!.toLowerCase())) return false;
  if (input.licence) {
    const lic = (p.licence || "").toLowerCase();
    const target = input.licence.toLowerCase();
    if (target === "other") {
      if (["mit", "apache-2.0", "gpl-3.0", "mpl-2.0", "bsd-2-clause", "bsd-3-clause"].includes(lic)) return false;
    } else if (!lic.includes(target)) {
      return false;
    }
  }
  if (input.pricing && p.pricing !== input.pricing) return false;
  if (input.hosting && !p.hosting.includes(input.hosting as ProjectDocument["hosting"][number])) return false;
  if (input.platform && !p.platforms.some((pl) => pl.toLowerCase() === input.platform!.toLowerCase())) return false;
  if (input.maintenance && p.maintenance !== input.maintenance) return false;
  if (input.source && p.source !== input.source) return false;
  if (input.verification) {
    if (input.verification === "verified" && !(p.verification.repositoryVerified && p.verification.officialWebsiteChecked)) return false;
    if (input.verification === "repository_verified" && !p.verification.repositoryVerified) return false;
    if (input.verification === "website_checked" && !p.verification.officialWebsiteChecked) return false;
    if (input.verification === "licence_checked" && !p.verification.licenceChecked) return false;
    if (input.verification === "maintainer_verified" && !p.verification.maintainerOwnershipVerified) return false;
  }
  return true;
}

export async function executeUniversalSearch(
  db: DatabaseContext,
  config: AppConfig,
  input: SearchQueryInput
): Promise<UniversalSearchResponse> {
  const pagination = parsePagination(input.page, input.limit, 60);
  const rawQuery = (input.q || "").trim();
  const baseFilter = buildMetadataFilter(input);

  if (!rawQuery) {
    const sortSpec: Record<string, 1 | -1> =
      input.sort === "trending" || input.sort === "daily"
        ? { "metrics.trendScoreDaily": -1, "metrics.dataQualityScore": -1 }
        : input.sort === "weekly"
          ? { "metrics.trendScoreWeekly": -1, "metrics.dataQualityScore": -1 }
          : input.sort === "monthly"
            ? { "metrics.trendScoreMonthly": -1, "metrics.dataQualityScore": -1 }
            : input.sort === "rising"
              ? { "metrics.risingScore": -1, "metrics.dataQualityScore": -1 }
              : input.sort === "recent"
                ? { lastUpdatedAt: -1, createdAt: -1 }
                : input.sort === "name"
                  ? { name: 1 }
                  : { "metrics.dataQualityScore": -1, "metrics.trendScoreDaily": -1 };

    const [items, total] = await Promise.all([
      db.projects.find(baseFilter).sort(sortSpec).skip(pagination.skip).limit(pagination.limit).toArray(),
      db.projects.countDocuments(baseFilter),
    ]);

    return {
      ...toPaginatedResult(items, total, pagination),
      query: "",
      mode: "browse",
      intent: null,
      externalResults: [],
    };
  }

  const intent = await QueryUnderstandingService.understand(rawQuery, config);

  // Use instance-cached BM25 index for < 5ms warm hybrid retrieval (no remote Mongo regex scan on every query)
  const idx = await getOrBuildSearchIndex(db, config);
  const topicForCandidates = intent.keywords.length > 0 ? intent.keywords : tokenizeWords(rawQuery);
  const compoundForCandidates = buildCompoundTokens(topicForCandidates);
  const bm25Terms = [
    ...new Set([
      ...topicForCandidates,
      ...compoundForCandidates,
      ...(intent.alternativeTo ? intent.alternativeTo.toLowerCase().split(/\s+/) : []),
    ]),
  ];
  const bm25Hits = idx.bm25.search(bm25Terms, 80);
  const bm25ScoreMap = new Map(bm25Hits.map((h) => [h.id, h.score]));
  const bm25ReasonsMap = new Map(bm25Hits.map((h) => [h.id, h.matchedFields]));

  const filteredDocs = idx.docs.filter((doc) => matchesMetadataInMemory(doc, input));
  const candidates = filteredDocs;

  const scored: SearchProjectResult[] = [];
  let dominantMode: UniversalSearchResponse["mode"] = "keyword";
  let highestScore = -1;

  for (const doc of candidates) {
    const { score, modeHint, reasons } = scoreProjectAgainstQuery(doc, rawQuery, intent);
    const bm25Boost = Math.min(28, (bm25ScoreMap.get(doc.slug) || 0) * 1.4);
    const combinedScore = score > 0 ? score + bm25Boost : bm25Boost >= 18 ? bm25Boost : 0;
    if (combinedScore >= 24) {
      const bmFields = bm25ReasonsMap.get(doc.slug);
      if (bmFields && bmFields.includes("name") && !reasons.includes("BM25 name match")) {
        reasons.push("BM25 name match");
      }
      scored.push({
        ...doc,
        relevanceScore: Math.round(combinedScore * 10) / 10,
        matchReasons: reasons,
      });
      if (combinedScore > highestScore) {
        highestScore = combinedScore;
        dominantMode = modeHint;
      }
    }
  }

  // Blend rank order with Reciprocal Rank Fusion (BM25 + Hybrid Semantic/Intent) when using default relevance sort
  if (!input.sort || input.sort === "relevance") {
    const bm25Rank = bm25Hits
      .filter((h) => scored.some((s) => s.slug === h.id))
      .map((h) => ({ id: h.id }));
    const hybridRank = [...scored]
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))
      .map((s) => ({ id: s.slug }));
    const rrfScores = new Map(
      reciprocalRankFusion([hybridRank, bm25Rank], 40).map((r) => [r.id, r.score])
    );
    scored.sort((a, b) => {
      const sa = (rrfScores.get(a.slug) || 0) * 1000 + (a.editorsPick ? 8 : 0) + (a.relevanceScore || 0) * 0.01;
      const sb = (rrfScores.get(b.slug) || 0) * 1000 + (b.editorsPick ? 8 : 0) + (b.relevanceScore || 0) * 0.01;
      return sb - sa;
    });
  } else if (input.sort === "trending") {
    scored.sort((a, b) => (b.metrics.trendScoreDaily - a.metrics.trendScoreDaily) || ((b.relevanceScore || 0) - (a.relevanceScore || 0)));
  } else if (input.sort === "recent") {
    scored.sort((a, b) => (b.lastUpdatedAt || "").localeCompare(a.lastUpdatedAt || "") || ((b.relevanceScore || 0) - (a.relevanceScore || 0)));
  } else {
    scored.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));
  }

  const total = scored.length;
  const pageItems = scored.slice(pagination.skip, pagination.skip + pagination.limit);

  let externalResults: ExternalSearchResult[] = [];
  const wantsLive = input.live === true || input.live === "true";
  if ((total < 3 || wantsLive) && pagination.page === 1) {
    const existingKeys = new Set<string>();
    for (const item of scored) {
      if (item.normalizedRepoKey) existingKeys.add(item.normalizedRepoKey);
      const rk = normalizeUrlKey(item.repository);
      if (rk) existingKeys.add(rk);
    }
    externalResults = await queryExternalSearchFallback(
      rawQuery,
      config,
      topicForCandidates,
      existingKeys
    );
  }

  // Record search analytics asynchronously (non-blocking)
  db.searchAnalytics
    .insertOne({
      query: rawQuery,
      normalizedQuery: rawQuery.toLowerCase(),
      mode: dominantMode,
      resultCount: total,
      usedLlm: intent.usedLlm,
      createdAt: new Date(),
    })
    .catch(() => {});

  return {
    ...toPaginatedResult(pageItems, total, pagination),
    query: rawQuery,
    mode: dominantMode,
    intent,
    externalResults,
  };
}

export async function getSearchSuggestions(db: DatabaseContext, rawQuery: string) {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();

  const [allProjects, categories, technologies, popularAgg] = await Promise.all([
    db.projects
      .find(
        { status: "published" },
        { projection: { slug: 1, name: 1, category: 1, kind: 1, mark: 1, color: 1, tags: 1, keywords: 1 } }
      )
      .toArray(),
    db.categories.find({}).sort({ order: 1 }).toArray(),
    db.technologies.find({}).sort({ projectCount: -1 }).limit(50).toArray(),
    db.searchAnalytics
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$normalizedQuery", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ])
      .toArray(),
  ]);

  const queryWords = tokenizeWords(qLower).filter((w) => !["free", "open", "source", "oss", "for", "best", "tool", "tools"].includes(w));
  const compounds = buildCompoundTokens(queryWords);

  const projectMatches = q
    ? allProjects
        .map((p) => {
          const nameL = p.name.toLowerCase();
          const collapsedName = nameL.replace(/(.)\1+/g, "$1");
          const collapsedQ = qLower.replace(/(.)\1+/g, "$1");
          const metaWords = new Set(tokenizeWords([nameL, p.category, ...(p.tags || []), ...(p.keywords || [])].join(" ")));
          const metaStems = new Set([...metaWords].map(normalizeStem));
          let rank = 0;
          if (nameL === qLower) rank = 120;
          else if (nameL.startsWith(qLower)) rank = 95;
          else if (qLower.length >= 4 && nameL.includes(qLower)) rank = 75;
          else if (collapsedName.startsWith(collapsedQ)) rank = 65;
          else rank = fuzzyTokenScore(qLower, nameL) * 50;

          for (const comp of compounds) {
            if (metaWords.has(comp) || metaStems.has(normalizeStem(comp))) {
              rank = Math.max(rank, 82);
            }
          }
          let wordHits = 0;
          for (const w of queryWords) {
            if (matchesFieldToken(metaWords, metaStems, nameL, w)) wordHits++;
          }
          if (wordHits > 0) {
            rank = Math.max(rank, 40 + wordHits * 20);
          }
          return { ...p, rank };
        })
        .filter((p) => p.rank >= 28)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 6)
    : allProjects.slice(0, 5);

  const categoryMatches = categories
    .filter((c) => !q || c.name.toLowerCase().includes(qLower) || fuzzyTokenScore(qLower, c.name) >= 0.55)
    .slice(0, 5)
    .map((c) => ({ slug: c.slug, name: c.name, note: c.note }));

  const techMatches = technologies
    .filter((t) => !q || t.name.toLowerCase().includes(qLower) || fuzzyTokenScore(qLower, t.name) >= 0.55)
    .slice(0, 6)
    .map((t) => ({ slug: t.slug, name: t.name, kind: t.kind }));

  const defaultQueries = [
    "Open-source Linux monitoring software",
    "Something like Postman but self-hosted",
    "Self-hosted alternatives to Notion",
    "Free APIs for weather data",
    "Lightweight AI models that run locally",
    "Database GUI tools",
  ];

  const popularQueries = [
    ...popularAgg.map((p) => p._id),
    ...defaultQueries,
  ].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 6);

  return {
    projects: projectMatches,
    categories: categoryMatches,
    technologies: techMatches,
    suggestedQueries: q
      ? defaultQueries.filter((dq) => dq.toLowerCase().includes(qLower)).slice(0, 4)
      : defaultQueries.slice(0, 4),
    popularSearches: popularQueries,
  };
}
