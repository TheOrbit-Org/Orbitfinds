export const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "Orbit Finds";
export const PRODUCT_TAGLINE =
  "Discover useful open-source software and genuinely free services, search by name or purpose, and trust what you find.";
export const TERMS_VERSION = "2026-12-01";
export const PRIVACY_VERSION = "2026-12-01";

/**
 * Validates a redirect `next` parameter as a strict same-origin relative path
 * to prevent open-redirect vulnerabilities.
 */
export function sanitizeNextPath(raw?: string | null, fallback = "/dashboard"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (/^[a-zA-Z]+:/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}
