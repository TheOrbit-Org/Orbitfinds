import { sanitizeUntrustedText } from "../core/security-guard.js";

export interface ParsedAwesomeEntry {
  externalId: string;
  name: string;
  description: string;
  websiteUrl?: string;
  repositoryUrl?: string;
  categoryHint?: string;
  licence?: string;
}

const KNOWN_LICENCES = /\b(MIT|Apache-2\.0|GPL-3\.0|GPL-2\.0|AGPL-3\.0|LGPL-3\.0|MPL-2\.0|BSD-3-Clause|BSD-2-Clause|ISC)\b/;

/**
 * Parses curated GitHub Awesome Markdown files (both bulleted Awesome lists like
 * `awesome-selfhosted` / `free-for-dev` and Markdown tables like `public-apis`)
 * with incremental checkpoint slicing and prompt-injection stripping.
 */
export function parseAwesomeMarkdownEntries(
  markdown: string,
  sourceIdentifier: string,
  offset = 0,
  limit = 25
): { entries: ParsedAwesomeEntry[]; nextOffset: number; totalParsed: number } {
  const lines = markdown.split(/\r?\n/);
  const allEntries: ParsedAwesomeEntry[] = [];
  const seen = new Set<string>();
  let currentHeading = "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const headingMatch = line.match(/^#{2,4}\s+(.+)/);
    if (headingMatch) {
      const h = sanitizeUntrustedText(headingMatch[1].replace(/\[.*?\]/g, ""), 80).text;
      if (h && !/^(contents|table of contents|contributing|license)$/i.test(h)) {
        currentHeading = h;
      }
      continue;
    }

    // Style A: Public APIs Markdown table row: | [Name](url) | Description | Auth | HTTPS | CORS |
    if (line.startsWith("|")) {
      const cells = line
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length >= 2) {
        const linkMatch = cells[0].match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/i);
        if (linkMatch) {
          const name = sanitizeUntrustedText(linkMatch[1], 120).text;
          const url = linkMatch[2].trim();
          const desc = sanitizeUntrustedText(cells[1], 400).text;
          const key = `${name.toLowerCase()}|${url.toLowerCase()}`;
          if (name && url && desc.length >= 8 && !seen.has(key)) {
            seen.add(key);
            const isRepo = /github\.com|gitlab\.com|codeberg\.org/i.test(url);
            allEntries.push({
              externalId: `${sourceIdentifier}:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              name,
              description: desc,
              websiteUrl: isRepo ? undefined : url,
              repositoryUrl: isRepo ? url : undefined,
              categoryHint: currentHeading || "APIs",
            });
          }
        }
      }
      continue;
    }

    // Style B: Bullet list item: - [Name](url) - Description ...
    const bulletMatch = line.match(/^[-*]\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*(?:[-–—:]\s*)?(.*)$/i);
    if (bulletMatch) {
      const name = sanitizeUntrustedText(bulletMatch[1], 120).text;
      const primaryUrl = bulletMatch[2].trim();
      const restRaw = bulletMatch[3] || "";

      // Skip anchor / TOC / badge links or obvious non-product blog/tutorial links
      if (
        /img\.shields\.io|github\.com\/sindresorhus\/awesome|awesome-selfhosted\/awesome-selfhosted/i.test(primaryUrl) ||
        /\b(awesome[- ]list|tutorial series|blog post|guide to building)\b/i.test(`${name} ${restRaw}`)
      ) {
        continue;
      }

      const repoLinkMatch = restRaw.match(/\[(?:Source\s*Code|GitHub|Repository|Repo)\]\((https?:\/\/[^)\s]+)\)/i);
      const isPrimaryRepo = /github\.com|gitlab\.com|codeberg\.org/i.test(primaryUrl);
      const repositoryUrl = repoLinkMatch?.[1] || (isPrimaryRepo ? primaryUrl : undefined);
      const websiteUrl = !isPrimaryRepo ? primaryUrl : undefined;

      const cleanedDesc = sanitizeUntrustedText(
        restRaw
          .replace(/\(\s*\[(?:Source\s*Code|Demo|Clients|Documentation)[^\)]*\)/gi, "")
          .replace(/`[^`]+`/g, "")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
        420
      ).text;

      const licenceMatch = restRaw.match(KNOWN_LICENCES);
      const key = `${name.toLowerCase()}|${(repositoryUrl || websiteUrl || "").toLowerCase()}`;
      if (name && cleanedDesc.length >= 10 && (repositoryUrl || websiteUrl) && !seen.has(key)) {
        seen.add(key);
        allEntries.push({
          externalId: `${sourceIdentifier}:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name,
          description: cleanedDesc,
          websiteUrl,
          repositoryUrl,
          categoryHint: currentHeading || undefined,
          licence: licenceMatch?.[1],
        });
      }
    }
  }

  const totalParsed = allEntries.length;
  const safeOffset = totalParsed > 0 ? offset % totalParsed : 0;
  const entries = allEntries.slice(safeOffset, safeOffset + limit);
  const nextOffset = totalParsed > 0 ? (safeOffset + entries.length) % totalParsed : 0;

  return { entries, nextOffset, totalParsed };
}

/**
 * Exponential backoff retry wrapper respecting rate limits cleanly.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 200
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = /429|timeout|503|502|ECONNRESET|rate/i.test(msg);
      if (!isRetryable || attempt === maxAttempts) break;
      const waitMs = baseDelayMs * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  throw lastError;
}
