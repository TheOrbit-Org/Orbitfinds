import type { ProjectType } from "../../database/schemas.js";
import { TRAINED_DISCOVERY_WEIGHTS } from "./discovery-weights.js";

/**
 * Custom-Trained Ultra-Light Discovery Intelligence Model
 * Replaces heavyweight SAST Transformer / PyTorch weights with a domain-trained
 * Multinomial Naive Bayes + TF-IDF Cosine Classifier compiled to compact JSON (< 250 KB)
 * suitable for serverless / Vercel execution.
 */

export interface DiscoveryWeightsArtifact {
  modelName: string;
  version: number;
  trainedAt: string;
  corpusSize: number;
  vocabSize: number;
  categories: string[];
  types: ProjectType[];
  categoryPriors: Record<string, number>;
  categoryTokenCounts: Record<string, number>;
  categoryTokenProbs: Record<string, Record<string, number>>;
  typePriors: Record<string, number>;
  typeTokenCounts: Record<string, number>;
  typeTokenProbs: Record<string, Record<string, number>>;
  idf: Record<string, number>;
  categoryCentroids: Record<string, Record<string, number>>;
  evalMetrics: {
    trainTop1Accuracy: number;
    trainTop2Accuracy: number;
    avgInferenceMs: number;
  };
}

export interface DiscoveryPrediction {
  topCategory: string;
  categories: Array<{ name: string; confidence: number }>;
  predictedType: ProjectType;
  typeConfidence: number;
  extractedFeatures: string[];
  latencyMs: number;
}

const MODEL_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "you", "are",
  "can", "use", "using", "used", "built", "free", "open", "source", "software", "tool",
  "tools", "app", "application", "platform", "project", "projects", "find", "need",
  "want", "something", "like", "make", "more", "fast", "simple", "modern", "without",
  "over", "under", "all", "any", "based", "support", "supports", "data",
]);

export function tokenizeIntelligenceText(text: string): string[] {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9+.#-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const tokens: string[] = [];
  for (const w of clean) {
    if (w.length < 2 || MODEL_STOPWORDS.has(w)) continue;
    tokens.push(w);
    if (w.endsWith("s") && w.length >= 4 && !w.endsWith("ss") && w !== "postgres" && w !== "kubernetes") {
      tokens.push(w.slice(0, -1));
    }
  }
  // Add informative adjacent bigrams for sharper phrase classification (e.g. "sub domains", "weather api")
  const baseWords = clean.filter((w) => w.length >= 2 && !MODEL_STOPWORDS.has(w));
  for (let i = 0; i < baseWords.length - 1; i++) {
    tokens.push(`${baseWords[i]}_${baseWords[i + 1]}`);
    const joined = `${baseWords[i]}${baseWords[i + 1]}`;
    if (joined.length >= 6) tokens.push(joined);
  }
  return tokens;
}

export interface TrainingSample {
  text: string;
  category: string;
  type: ProjectType;
}

export function trainDiscoveryModelFromCorpus(samples: TrainingSample[]): DiscoveryWeightsArtifact {
  const categories = [...new Set(samples.map((s) => s.category))].sort();
  const types = [...new Set(samples.map((s) => s.type))].sort() as ProjectType[];

  const docFreq = new Map<string, number>();
  const tokenizedSamples = samples.map((s) => {
    const toks = tokenizeIntelligenceText(s.text);
    const unique = new Set(toks);
    for (const t of unique) {
      docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
    return { ...s, toks };
  });

  // Keep discriminative corpus vocabulary (tokens appearing >= 2 times) for ultra-light (<200 KB) Vercel deployment
  const vocab = new Set<string>();
  const totalDocs = Math.max(1, samples.length);
  for (const [tok, df] of docFreq.entries()) {
    if (df >= 2 && tok.length >= 2 && tok.length <= 28) {
      vocab.add(tok);
    }
  }
  const vocabSize = Math.max(1, vocab.size);

  const idf: Record<string, number> = {};
  for (const tok of vocab) {
    const df = docFreq.get(tok) || 1;
    idf[tok] = Number((Math.log((totalDocs + 1) / (df + 1)) + 1).toFixed(4));
  }

  // Fit Multinomial Naive Bayes for Categories + Types
  const catDocCounts: Record<string, number> = {};
  const catWordTotals: Record<string, number> = {};
  const catWordFreq: Record<string, Map<string, number>> = {};
  const catCentroids: Record<string, Record<string, number>> = {};

  const typeDocCounts: Record<string, number> = {};
  const typeWordTotals: Record<string, number> = {};
  const typeWordFreq: Record<string, Map<string, number>> = {};

  for (const c of categories) {
    catDocCounts[c] = 0;
    catWordTotals[c] = 0;
    catWordFreq[c] = new Map();
    catCentroids[c] = {};
  }
  for (const t of types) {
    typeDocCounts[t] = 0;
    typeWordTotals[t] = 0;
    typeWordFreq[t] = new Map();
  }

  for (const sample of tokenizedSamples) {
    catDocCounts[sample.category] += 1;
    typeDocCounts[sample.type] += 1;
    for (const tok of sample.toks) {
      if (!vocab.has(tok)) continue;
      catWordTotals[sample.category] += 1;
      catWordFreq[sample.category].set(tok, (catWordFreq[sample.category].get(tok) || 0) + 1);

      typeWordTotals[sample.type] += 1;
      typeWordFreq[sample.type].set(tok, (typeWordFreq[sample.type].get(tok) || 0) + 1);
    }
  }

  const alpha = 0.25;
  const categoryPriors: Record<string, number> = {};
  const categoryTokenCounts: Record<string, number> = {};
  const categoryTokenProbs: Record<string, Record<string, number>> = {};

  for (const c of categories) {
    categoryPriors[c] = Number(Math.log((catDocCounts[c] + 0.5) / (totalDocs + categories.length * 0.5)).toFixed(4));
    const denom = catWordTotals[c] + alpha * vocabSize;
    categoryTokenCounts[c] = denom;
    categoryTokenProbs[c] = {};
    const centroidVec: Array<[string, number]> = [];
    for (const [tok, count] of catWordFreq[c].entries()) {
      const logProb = Math.log((count + alpha) / denom);
      categoryTokenProbs[c][tok] = Number(logProb.toFixed(4));
      centroidVec.push([tok, count * (idf[tok] || 1)]);
    }
    // Store top-45 normalized TF-IDF weights per category centroid
    centroidVec.sort((a, b) => b[1] - a[1]);
    const topVec = centroidVec.slice(0, 45);
    const norm = Math.sqrt(topVec.reduce((acc, [, v]) => acc + v * v, 0)) || 1;
    for (const [tok, val] of topVec) {
      catCentroids[c][tok] = Number((val / norm).toFixed(4));
    }
  }

  const typePriors: Record<string, number> = {};
  const typeTokenCounts: Record<string, number> = {};
  const typeTokenProbs: Record<string, Record<string, number>> = {};

  for (const t of types) {
    typePriors[t] = Number(Math.log((typeDocCounts[t] + 0.5) / (totalDocs + types.length * 0.5)).toFixed(4));
    const denom = typeWordTotals[t] + alpha * vocabSize;
    typeTokenCounts[t] = denom;
    typeTokenProbs[t] = {};
    for (const [tok, count] of typeWordFreq[t].entries()) {
      typeTokenProbs[t][tok] = Number(Math.log((count + alpha) / denom).toFixed(4));
    }
  }

  const artifact: DiscoveryWeightsArtifact = {
    modelName: "orbit-discovery-slm-v1",
    version: 1,
    trainedAt: new Date().toISOString(),
    corpusSize: samples.length,
    vocabSize,
    categories,
    types,
    categoryPriors,
    categoryTokenCounts,
    categoryTokenProbs,
    typePriors,
    typeTokenCounts,
    typeTokenProbs,
    idf,
    categoryCentroids: catCentroids,
    evalMetrics: { trainTop1Accuracy: 0, trainTop2Accuracy: 0, avgInferenceMs: 0 },
  };

  // Self-evaluate on corpus
  const model = new DiscoveryClassifierModel(artifact);
  let top1 = 0;
  let top2 = 0;
  const t0 = performance.now();
  for (const s of samples) {
    const pred = model.predict(s.text);
    if (pred.topCategory === s.category) top1++;
    if (pred.categories.slice(0, 2).some((c) => c.name === s.category)) top2++;
  }
  const elapsed = performance.now() - t0;
  artifact.evalMetrics = {
    trainTop1Accuracy: Number((top1 / totalDocs).toFixed(4)),
    trainTop2Accuracy: Number((top2 / totalDocs).toFixed(4)),
    avgInferenceMs: Number((elapsed / totalDocs).toFixed(4)),
  };

  return artifact;
}

export class DiscoveryClassifierModel {
  constructor(public readonly weights: DiscoveryWeightsArtifact) {}

  predict(text: string): DiscoveryPrediction {
    const t0 = performance.now();
    const toks = tokenizeIntelligenceText(text);
    const alpha = 0.25;
    const vocabSize = Math.max(1, this.weights.vocabSize);

    // Build normalized TF-IDF vector for cosine centroid similarity
    const tf = new Map<string, number>();
    for (const tok of toks) {
      tf.set(tok, (tf.get(tok) || 0) + 1);
    }
    let queryNormSq = 0;
    const queryVec = new Map<string, number>();
    for (const [tok, count] of tf.entries()) {
      const idfVal = this.weights.idf[tok] || 1;
      const w = (1 + Math.log(count)) * idfVal;
      queryVec.set(tok, w);
      queryNormSq += w * w;
    }
    const queryNorm = Math.sqrt(queryNormSq) || 1;

    const catScores = this.weights.categories.map((cat) => {
      let logScore = this.weights.categoryPriors[cat] ?? -3;
      const probs = this.weights.categoryTokenProbs[cat] || {};
      const defaultLog = Math.log(alpha / Math.max(1, (this.weights.categoryTokenCounts[cat] || 100) + alpha * vocabSize));

      for (const tok of toks) {
        logScore += probs[tok] ?? defaultLog;
      }

      // Blend cosine similarity with category centroid
      const centroid = this.weights.categoryCentroids[cat] || {};
      let dot = 0;
      for (const [tok, qVal] of queryVec.entries()) {
        if (centroid[tok]) dot += (qVal / queryNorm) * centroid[tok];
      }
      return { name: cat, rawScore: logScore + dot * 8 };
    });

    const maxCat = Math.max(...catScores.map((c) => c.rawScore));
    const catExps = catScores.map((c) => ({ name: c.name, exp: Math.exp(c.rawScore - maxCat) }));
    const catSum = catExps.reduce((a, b) => a + b.exp, 0) || 1;
    const rankedCategories = catExps
      .map((c) => ({ name: c.name, confidence: Number((c.exp / catSum).toFixed(4)) }))
      .sort((a, b) => b.confidence - a.confidence);

    const typeScores = this.weights.types.map((t) => {
      let logScore = this.weights.typePriors[t] ?? -2;
      const probs = this.weights.typeTokenProbs[t] || {};
      const defaultLog = Math.log(alpha / Math.max(1, (this.weights.typeTokenCounts[t] || 100) + alpha * vocabSize));
      for (const tok of toks) {
        logScore += probs[tok] ?? defaultLog;
      }
      return { name: t, rawScore: logScore };
    });

    const maxType = Math.max(...typeScores.map((t) => t.rawScore));
    const typeExps = typeScores.map((t) => ({ name: t.name, exp: Math.exp(t.rawScore - maxType) }));
    const typeSum = typeExps.reduce((a, b) => a + b.exp, 0) || 1;
    const bestType = typeExps.sort((a, b) => b.exp - a.exp)[0];

    return {
      topCategory: rankedCategories[0]?.name || "Developer Tools",
      categories: rankedCategories.slice(0, 3),
      predictedType: bestType?.name || "OSS",
      typeConfidence: Number(((bestType?.exp || 1) / typeSum).toFixed(4)),
      extractedFeatures: [...tf.keys()].slice(0, 8),
      latencyMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  /**
   * Computes trained IDF-weighted cosine similarity (0..1) between a query and project text
   * so the custom-trained Discovery model directly ranks and retrieves matching tools.
   */
  scoreSemanticSimilarity(queryText: string, docText: string): number {
    const qToks = tokenizeIntelligenceText(queryText);
    const dToks = tokenizeIntelligenceText(docText);
    if (qToks.length === 0 || dToks.length === 0) return 0;

    const qTf = new Map<string, number>();
    for (const t of qToks) qTf.set(t, (qTf.get(t) || 0) + 1);

    const dTf = new Map<string, number>();
    for (const t of dToks) dTf.set(t, (dTf.get(t) || 0) + 1);

    let dot = 0;
    let qNormSq = 0;
    let dNormSq = 0;

    for (const [t, c] of qTf.entries()) {
      const w = (1 + Math.log(c)) * (this.weights.idf[t] || 1.5);
      qNormSq += w * w;
      const dCount = dTf.get(t);
      if (dCount) {
        const dw = (1 + Math.log(dCount)) * (this.weights.idf[t] || 1.5);
        dot += w * dw;
      }
    }
    for (const [t, c] of dTf.entries()) {
      const dw = (1 + Math.log(c)) * (this.weights.idf[t] || 1.5);
      dNormSq += dw * dw;
    }

    const denom = Math.sqrt(qNormSq) * Math.sqrt(dNormSq);
    return denom > 0 ? Number((dot / denom).toFixed(4)) : 0;
  }
}

let cachedModel: DiscoveryClassifierModel | null = null;

export function getDiscoveryModel(): DiscoveryClassifierModel {
  if (cachedModel) return cachedModel;
  cachedModel = new DiscoveryClassifierModel(TRAINED_DISCOVERY_WEIGHTS);
  return cachedModel;
}

export function clearDiscoveryModelCache(): void {
  cachedModel = null;
}
