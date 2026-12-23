export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export function buildNgrams(text: string, n = 3): string[] {
  const clean = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const grams = new Set<string>();
  for (const word of clean.split(/\s+/)) {
    if (!word) continue;
    if (word.length <= n) {
      grams.add(word);
      continue;
    }
    for (let i = 0; i <= word.length - n; i++) {
      grams.add(word.slice(i, i + n));
    }
  }
  return [...grams];
}

export function fuzzyTokenScore(queryToken: string, candidateToken: string): number {
  const q = queryToken.toLowerCase();
  const c = candidateToken.toLowerCase();
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.startsWith(q) || q.startsWith(c)) return 0.85;
  if (c.includes(q)) return 0.72;
  const maxLen = Math.max(q.length, c.length);
  if (maxLen < 4) return 0;
  const dist = levenshteinDistance(q, c);
  const threshold = maxLen >= 8 ? 2 : 1;
  if (dist <= threshold) {
    return Math.max(0.45, 1 - dist / maxLen);
  }
  return 0;
}
