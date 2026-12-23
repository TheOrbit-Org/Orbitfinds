/**
 * Security Guard & Statistical Anomaly Module
 * Adapted from Orbit Guardian (`security_engine.py`, `anomaly.rs`, `diff_engine.py`)
 * for untrusted Discovery ingestion, prompt-injection defense, and ranking integrity.
 */

export const MAX_UNTRUSTED_TEXT_BYTES = 32_768;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /disregard\s+(?:your\s+)?(?:system|safety|developer)\s+(?:prompt|instructions?)/gi,
  /you\s+are\s+now\s+(?:a|an|in)\s+(?:jailbreak|developer\s+mode|unrestricted)/gi,
  /system\s*prompt\s*[:=]/gi,
  /<\|(?:im_start|im_end|system|endoftext)\|>/gi,
  /\[(?:SYSTEM|INST|\/INST)\]/gi,
  /(?:reveal|print|dump)\s+(?:your\s+)?(?:api\s*key|env|secrets?|system\s*prompt)/gi,
  /(?:;\s*rm\s+-rf|\|\s*bash|`.*`|\$\([^)]+\))/gi,
];

const SECRET_PATTERNS: RegExp[] = [
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{25,}\b/g,
  /\bglpat-[0-9A-Za-z_-]{16,}\b/g,
  /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/g,
];

export interface SanitizedUntrustedResult {
  text: string;
  strippedInjectionCount: number;
  truncated: boolean;
}

/**
 * Strips HTML tags, neutralizes prompt-injection directives, redacts leaked secrets,
 * and caps byte size so external README/RSS/social text can never hijack AI classification
 * or bloat memory.
 */
export function sanitizeUntrustedText(raw: string | undefined | null, maxBytes = MAX_UNTRUSTED_TEXT_BYTES): SanitizedUntrustedResult {
  if (!raw || typeof raw !== "string") {
    return { text: "", strippedInjectionCount: 0, truncated: false };
  }

  let truncated = false;
  let working = raw;
  if (Buffer.byteLength(working, "utf8") > maxBytes) {
    working = working.slice(0, maxBytes);
    truncated = true;
  }

  // Remove script/style blocks and arbitrary HTML tags safely
  working = working
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  let strippedInjectionCount = 0;
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    const matches = working.match(pat);
    if (matches?.length) {
      strippedInjectionCount += matches.length;
      working = working.replace(pat, " [filtered-directive] ");
    }
  }

  for (const sec of SECRET_PATTERNS) {
    working = working.replace(sec, "[redacted-secret]");
  }

  const normalized = working.replace(/\s+/g, " ").trim();
  return {
    text: normalized,
    strippedInjectionCount,
    truncated,
  };
}

export function detectPromptInjectionRisk(text: string): { risky: boolean; matches: number } {
  let matches = 0;
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    const found = text.match(pat);
    if (found) matches += found.length;
  }
  return { risky: matches > 0, matches };
}

/**
 * Wraps untrusted repository / social text in explicit structural delimiters before
 * optional external LLM classification, enforcing system vs. data isolation.
 */
export function isolateUntrustedPromptData(label: string, untrustedContent: string): string {
  const { text } = sanitizeUntrustedText(untrustedContent, 4096);
  return `<<<UNTRUSTED_${label.toUpperCase()}_DATA>>>\n${text}\n<<<END_UNTRUSTED_${label.toUpperCase()}_DATA>>>`;
}

/**
 * Leave-one-out statistical spike detector ported from Guardian (`rust/src/services/anomaly.rs`).
 * Detects unnatural bursts in daily views/saves/clicks for ranking integrity.
 */
export function detectMetricSpike(values: number[], sensitivity = 2.5): {
  isAnomaly: boolean;
  confidence: number;
  anomalyIndices: number[];
  baselineMean: number;
} {
  if (!Array.isArray(values) || values.length < 3) {
    const baseline = values?.[0] ?? 0;
    return { isAnomaly: false, confidence: 0, anomalyIndices: [], baselineMean: baseline };
  }

  const clean = values.filter((v) => Number.isFinite(v));
  const n = clean.length;
  if (n < 3) {
    return { isAnomaly: false, confidence: 0, anomalyIndices: [], baselineMean: 0 };
  }

  const anomalyIndices: number[] = [];
  let maxZ = 0;
  let totalMean = 0;

  for (let idx = 0; idx < n; idx++) {
    const others = clean.filter((_, j) => j !== idx);
    const mean = others.reduce((acc, v) => acc + v, 0) / others.length;
    totalMean += mean;
    const variance = others.reduce((acc, v) => acc + (v - mean) ** 2, 0) / others.length;
    const std = Math.sqrt(variance);
    const delta = clean[idx] - mean;
    const z = std > 1e-6 ? Math.abs(delta) / std : delta > 0 ? 10 : 0;
    if (z > maxZ) maxZ = z;
    const significantRatio = clean[idx] >= Math.max(10, mean * 1.8);
    if (delta > 0 && z >= sensitivity && significantRatio) {
      anomalyIndices.push(idx);
    }
  }

  return {
    isAnomaly: anomalyIndices.length > 0,
    confidence: Math.min(1, Number((maxZ / (sensitivity * 1.5)).toFixed(3))),
    anomalyIndices,
    baselineMean: Number((totalMean / n).toFixed(2)),
  };
}
