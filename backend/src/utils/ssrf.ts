import dns from "node:dns/promises";
import net from "node:net";
import { badRequest } from "./errors.js";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
  "100.100.100.200",
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ip: string, network: string, prefix: number): boolean {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(network) & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;

  if (net.isIPv4(normalized)) {
    return (
      inCidr4(normalized, "0.0.0.0", 8) ||
      inCidr4(normalized, "10.0.0.0", 8) ||
      inCidr4(normalized, "100.64.0.0", 10) ||
      inCidr4(normalized, "127.0.0.0", 8) ||
      inCidr4(normalized, "169.254.0.0", 16) ||
      inCidr4(normalized, "172.16.0.0", 12) ||
      inCidr4(normalized, "192.0.0.0", 24) ||
      inCidr4(normalized, "192.0.2.0", 24) ||
      inCidr4(normalized, "192.168.0.0", 16) ||
      inCidr4(normalized, "198.18.0.0", 15) ||
      inCidr4(normalized, "198.51.100.0", 24) ||
      inCidr4(normalized, "203.0.113.0", 24) ||
      inCidr4(normalized, "224.0.0.0", 4) ||
      inCidr4(normalized, "240.0.0.0", 4)
    );
  }

  if (net.isIPv6(normalized)) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
      return true;
    }
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    return false;
  }

  return true;
}

export function validateExternalHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw badRequest("Invalid URL format.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw badRequest("Only http and https URLs are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw badRequest("URLs with embedded credentials are not allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw badRequest("Target hostname is not permitted.");
  }
  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    throw badRequest("Private or reserved IP addresses are not permitted.");
  }
  return parsed;
}

/**
 * Validates a URL and resolves DNS to prevent SSRF / DNS rebinding against private or metadata IPs.
 */
export async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
  const parsed = validateExternalHttpUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw badRequest("Private or reserved IP addresses are not permitted.");
    }
    return parsed;
  }

  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw badRequest(`Unable to resolve hostname: ${host}`);
  }
  if (!records.length) {
    throw badRequest(`No DNS records found for hostname: ${host}`);
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw badRequest("Hostname resolves to a blocked private or reserved IP.");
    }
  }
  return parsed;
}

export async function safeFetchWithRedirectCheck(
  rawUrl: string,
  init: RequestInit = {},
  maxRedirects = 3
): Promise<Response> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeOutboundUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      ...init,
      redirect: "manual",
      signal: init.signal ?? AbortSignal.timeout(8000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return response;
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    return response;
  }
  throw badRequest("Too many redirects while validating external URL.");
}
