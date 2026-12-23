/**
 * SourceConnector Contract & Token-Bucket Rate Limiter
 * Token bucket ported from Orbit Guardian (`rust/src/rate_limit.rs`).
 */

import type { SourceReliabilityTier } from "../../database/schemas.js";

export type ConnectorProvider =
  | "github"
  | "gitlab"
  | "codeberg"
  | "awesome_list"
  | "ecosystems"
  | "devshelf"
  | "hackernews"
  | "rss"
  | "web_search"
  | "reddit"
  | "discord"
  | "instagram";

export interface SourceMetadata {
  provider: ConnectorProvider;
  displayName: string;
  reliabilityTier: SourceReliabilityTier;
  requiresCredentials: boolean;
  credentialEnvVars: string[];
  rateLimitPerMinute: number;
  notes: string;
}

export interface NormalizedDiscoveryRecord {
  provider: ConnectorProvider;
  externalId: string;
  name: string;
  description: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  documentationUrl?: string;
  licence?: string;
  stars: number;
  topics: string[];
  language?: string;
  lastPushedAt?: string;
  archived: boolean;
  sourceUrl: string;
  retrievedAt: string;
  rawSummary: Record<string, unknown>;
}

export interface ConnectorCollectContext {
  queryOrUrl: string;
  limit: number;
  checkpoint?: string;
  githubToken?: string;
  githubClientId?: string;
  githubClientSecret?: string;
  gitlabToken?: string;
  externalSearchUrl?: string;
  externalSearchApiKey?: string;
}

export interface SourceConnector<TRaw = unknown> {
  getSourceMetadata(): SourceMetadata;
  collect(ctx: ConnectorCollectContext): Promise<TRaw[]>;
  normalize(raw: TRaw, ctx: ConnectorCollectContext): NormalizedDiscoveryRecord | null;
  validate(record: NormalizedDiscoveryRecord): Promise<{ valid: boolean; reason?: string }>;
  handleRateLimit(): Promise<boolean>;
  reportErrors(err: unknown): { code: string; message: string; retryable: boolean };
}

export class BoundedTokenBucket {
  private tokens: number;
  private lastRefill: number;

  constructor(private readonly requestsPerMinute: number) {
    this.tokens = Math.max(1, requestsPerMinute);
    this.lastRefill = Date.now();
  }

  allow(): boolean {
    const now = Date.now();
    const elapsedSec = (now - this.lastRefill) / 1000;
    const refillRate = Math.max(1, this.requestsPerMinute) / 60;
    this.tokens = Math.min(Math.max(1, this.requestsPerMinute), this.tokens + elapsedSec * refillRate);
    this.lastRefill = now;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }
}
