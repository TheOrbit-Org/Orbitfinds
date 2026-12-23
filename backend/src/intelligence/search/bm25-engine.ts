import { fuzzyTokenScore } from "../../utils/levenshtein.js";

/**
 * Pure-TypeScript Field-Weighted BM25 Retrieval Engine + RRF Fusion.
 * Runs in < 2ms with zero native dependencies, zero PyTorch/ONNX, Vercel-safe.
 */

export interface Bm25Document {
  id: string;
  name: string;
  aliases?: string[];
  alternativeTo?: string[];
  tags?: string[];
  keywords?: string[];
  category?: string;
  description?: string;
}

export interface Bm25ScoredHit {
  id: string;
  score: number;
  matchedTerms: string[];
  matchedFields: string[];
}

export interface Bm25IndexStats {
  docCount: number;
  vocabSize: number;
  avgDocLen: number;
}

const BM25_FIELD_WEIGHTS = {
  name: 5.0,
  aliases: 4.0,
  alternativeTo: 4.0,
  tags: 2.5,
  keywords: 2.2,
  category: 1.8,
  description: 1.0,
} as const;

const K1 = 1.5;
const B = 0.75;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#-]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function reciprocalRankFusion(
  rankings: Array<Array<{ id: string }>>,
  k = 60
): Array<{ id: string; score: number }> {
  const scores = new Map<string, number>();
  for (const list of rankings) {
    for (let rank = 0; rank < list.length; rank++) {
      const id = list[rank].id;
      scores.set(id, (scores.get(id) || 0) + 1 / (k + rank + 1));
    }
  }
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

export class FieldWeightedBm25Index {
  private docLengths: number[] = [];
  private avgDocLen = 1;
  private docFreq = new Map<string, number>();
  private postings = new Map<string, Array<{ docIdx: number; weightedTf: number; fields: Set<string> }>>();
  private docIds: string[] = [];
  private vocab: string[] = [];

  constructor(docs: Bm25Document[]) {
    this.build(docs);
  }

  private build(docs: Bm25Document[]): void {
    const N = docs.length;
    this.docIds = docs.map((d) => d.id);
    this.docLengths = new Array(N).fill(0);

    let totalLen = 0;
    for (let idx = 0; idx < N; idx++) {
      const doc = docs[idx];
      const termWeightedTf = new Map<string, number>();
      const termFields = new Map<string, Set<string>>();
      let weightedLen = 0;

      const addField = (fieldName: keyof typeof BM25_FIELD_WEIGHTS, raw: string) => {
        if (!raw) return;
        const w = BM25_FIELD_WEIGHTS[fieldName];
        const toks = tokenize(raw);
        for (const t of toks) {
          termWeightedTf.set(t, (termWeightedTf.get(t) || 0) + w);
          let fset = termFields.get(t);
          if (!fset) {
            fset = new Set<string>();
            termFields.set(t, fset);
          }
          fset.add(fieldName);
          weightedLen += w;
        }
      };

      addField("name", doc.name || "");
      addField("aliases", (doc.aliases || []).join(" "));
      addField("alternativeTo", (doc.alternativeTo || []).join(" "));
      addField("tags", (doc.tags || []).join(" "));
      addField("keywords", (doc.keywords || []).join(" "));
      addField("category", doc.category || "");
      addField("description", doc.description || "");

      this.docLengths[idx] = Math.max(1, weightedLen);
      totalLen += this.docLengths[idx];

      for (const [term, weightedTf] of termWeightedTf.entries()) {
        this.docFreq.set(term, (this.docFreq.get(term) || 0) + 1);
        let list = this.postings.get(term);
        if (!list) {
          list = [];
          this.postings.set(term, list);
        }
        list.push({ docIdx: idx, weightedTf, fields: termFields.get(term)! });
      }
    }

    this.avgDocLen = N > 0 ? Math.max(1, totalLen / N) : 1;
    this.vocab = [...this.docFreq.keys()];
  }

  getStats(): Bm25IndexStats {
    return {
      docCount: this.docIds.length,
      vocabSize: this.vocab.length,
      avgDocLen: Number(this.avgDocLen.toFixed(2)),
    };
  }

  private expandTypoTerm(term: string): string[] {
    if (this.postings.has(term) || term.length < 4) return [term];
    const matches: Array<{ t: string; s: number }> = [];
    for (const candidate of this.vocab) {
      if (Math.abs(candidate.length - term.length) > 2) continue;
      const s = fuzzyTokenScore(term, candidate);
      if (s >= 0.72) matches.push({ t: candidate, s });
    }
    matches.sort((a, b) => b.s - a.s);
    return matches.length > 0 ? matches.slice(0, 2).map((m) => m.t) : [term];
  }

  search(queryTerms: string[], limit = 25): Bm25ScoredHit[] {
    const N = this.docIds.length;
    if (N === 0 || queryTerms.length === 0) return [];

    const scores = new Map<number, number>();
    const matchedTerms = new Map<number, Set<string>>();
    const matchedFields = new Map<number, Set<string>>();

    for (const rawTerm of queryTerms) {
      const normalized = rawTerm.toLowerCase().trim();
      if (!normalized || normalized.length < 2) continue;
      const expanded = this.expandTypoTerm(normalized);
      const isFuzzy = expanded[0] !== normalized;

      for (const term of expanded) {
        const list = this.postings.get(term);
        if (!list) continue;
        const df = this.docFreq.get(term) || 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const penalty = isFuzzy ? 0.78 : 1.0;

        for (const posting of list) {
          const dl = this.docLengths[posting.docIdx];
          const tfNorm =
            (posting.weightedTf * (K1 + 1)) /
            (posting.weightedTf + K1 * (1 - B + B * (dl / this.avgDocLen)));
          const add = idf * tfNorm * penalty;
          scores.set(posting.docIdx, (scores.get(posting.docIdx) || 0) + add);

          let mt = matchedTerms.get(posting.docIdx);
          if (!mt) {
            mt = new Set();
            matchedTerms.set(posting.docIdx, mt);
          }
          mt.add(term);

          let mf = matchedFields.get(posting.docIdx);
          if (!mf) {
            mf = new Set();
            matchedFields.set(posting.docIdx, mf);
          }
          for (const f of posting.fields) mf.add(f);
        }
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([docIdx, score]) => ({
        id: this.docIds[docIdx],
        score: Number(score.toFixed(4)),
        matchedTerms: [...(matchedTerms.get(docIdx) || [])],
        matchedFields: [...(matchedFields.get(docIdx) || [])],
      }));
  }
}
