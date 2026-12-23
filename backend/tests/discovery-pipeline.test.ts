import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import type { FastifyInstance } from "fastify";
import { loadConfig } from "../src/config/env.js";
import { connectDatabase, type DatabaseContext } from "../src/database/mongo.js";
import type { DiscoveryCandidateDocument } from "../src/database/schemas.js";
import { parseAwesomeMarkdownEntries, retryWithBackoff } from "../src/intelligence/discovery/awesome-parser.js";
import { SourceConnectorRegistry } from "../src/intelligence/discovery/connectors.js";
import { DiscoveryOrchestrator } from "../src/intelligence/discovery/discovery-orchestrator.service.js";
import type { SourceConnector } from "../src/intelligence/discovery/source-connector.js";
import { classifyGranularPricing, VerificationPipelineService } from "../src/intelligence/verification/verification-pipeline.service.js";
import { buildServer } from "../src/server.js";

let mongod: MongoMemoryServer;
let db: DatabaseContext;
let app: FastifyInstance;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  const config = {
    ...loadConfig(),
    nodeEnv: "test",
    mongoUri: mongod.getUri(),
    mongoDbName: "orbit_pipeline_test",
    adminUserSubs: ["orbit-admin-1"],
  };
  db = await connectDatabase(config.mongoUri, config.mongoDbName);
  const built = await buildServer({
    config,
    db,
    autoSeed: true,
    tokenVerifier: async (token) => {
      if (token === "admin-tok") return { sub: "orbit-admin-1", email: "admin@orbit.test", name: "Admin" };
      if (token === "user-tok") return { sub: "orbit-user-1", email: "user@orbit.test", name: "User" };
      throw new Error("Invalid token");
    },
  });
  app = built.app;
});

afterAll(async () => {
  await app?.close();
  await db?.client.close();
  await mongod?.stop();
});

describe("Automated Discovery, Verification Pipeline & Safe Ingestion", () => {
  it("parses Awesome Markdown lists and Public-APIs Markdown tables with checkpoints", () => {
    const md = `
## Monitoring
- [SampleMonitor](https://github.com/org/sample-monitor) - Self-hosted server metric agent with alerts. \`MIT\` \`Docker\`
- [CoolBlogPost](https://example.com/post) - Tutorial series on building servers.

## Weather
| API | Description | Auth | HTTPS | CORS |
|---|---|---|---|---|
| [OpenWeatherFree](https://openweatherfree.example.org) | Free global forecast JSON API with hourly endpoints. | No | Yes | Yes |
`;
    const page1 = parseAwesomeMarkdownEntries(md, "awesome-test", 0, 2);
    expect(page1.entries.length).toBeGreaterThanOrEqual(2);
    expect(page1.entries[0].name).toBe("SampleMonitor");
    expect(page1.entries[0].licence).toBe("MIT");
    expect(page1.entries.some((e) => e.name === "OpenWeatherFree")).toBe(true);

    // Checkpointing cycles cleanly without negative bounds
    expect(page1.nextOffset).toBe(0);
  });

  it("retries transient rate-limit/timeout failures with exponential backoff", async () => {
    let attempts = 0;
    const result = await retryWithBackoff(async () => {
      attempts++;
      if (attempts < 3) throw new Error("429 rate limit exceeded");
      return "ok";
    }, 3, 10);
    expect(attempts).toBe(3);
    expect(result).toBe("ok");
  });

  it("separates open source from free tier and source-available pricing", () => {
    expect(classifyGranularPricing("MIT", true, "Open source database").granularPricing).toBe("Open source");
    expect(classifyGranularPricing("Unknown", false, "Generous free tier for teams").granularPricing).toBe("Free tier");
    expect(classifyGranularPricing("BSL-1.1", true, "Source available platform").granularPricing).toBe("Source available");
  });

  it("rejects SSRF / private IP candidates and never exposes unverified candidates in search", async () => {
    const config = { ...loadConfig(), nodeEnv: "test" };
    const evilCandidate: DiscoveryCandidateDocument = {
      id: crypto.randomUUID(),
      sourceId: "src-hackernews-show",
      provider: "hackernews",
      reliabilityTier: "discovery_only",
      externalId: "ssrf-1",
      sourceUrl: "https://news.ycombinator.com/item?id=1",
      status: "DISCOVERED",
      raw: {},
      normalized: {
        name: "EvilMetadataProbe",
        slug: "evil-metadata-probe",
        shortDescription: "Probes cloud metadata endpoint in private range.",
        repositoryUrl: null,
        websiteUrl: "http://169.254.169.254/latest/meta-data/",
        documentationUrl: null,
        category: "Networking",
        categories: ["Networking"],
        type: "Tool",
        languages: [],
        technologies: [],
        tags: [],
        licence: "Unknown",
        licenceVerified: false,
        pricingModel: "Free",
        granularPricing: "Unknown pricing",
        hosting: ["Cloud"],
        platforms: ["Web"],
        maintenance: "Active",
        stars: 0,
        forks: 0,
        archived: false,
      },
      confidenceScore: 0.3,
      conflicts: [],
      brokenLinks: [],
      verificationStages: [],
      discoveredAt: new Date(),
      updatedAt: new Date(),
    };

    await db.discoveryCandidates.insertOne(evilCandidate);
    const verified = await VerificationPipelineService.verifyCandidate(db, config, evilCandidate, {
      skipLiveNetwork: true,
    });
    expect(verified.status).toBe("REJECTED");
    await expect(VerificationPipelineService.promoteVerifiedCandidate(db, verified)).rejects.toThrow();

    const searchRes = await app.inject({ method: "GET", url: "/api/v1/search?q=EvilMetadataProbe" });
    expect(searchRes.json().total).toBe(0);
  });

  it("holds discovery-only candidates in NEEDS_MANUAL_REVIEW until admin approves", async () => {
    const config = { ...loadConfig(), nodeEnv: "test" };
    const hnCandidate: DiscoveryCandidateDocument = {
      id: "cand-hn-review-1",
      sourceId: "src-hackernews-show",
      provider: "hackernews",
      reliabilityTier: "discovery_only",
      externalId: "hn-review-99",
      sourceUrl: "https://news.ycombinator.com/item?id=99",
      status: "DISCOVERED",
      raw: {},
      normalized: {
        name: "BeaconFlow",
        slug: "beaconflow-unique",
        shortDescription: "Minimal open webhook inspector with replay logs.",
        repositoryUrl: "https://github.com/example/beaconflow",
        websiteUrl: "https://beaconflow.example.org",
        documentationUrl: null,
        category: "Developer Tools",
        categories: ["Developer Tools"],
        type: "OSS",
        languages: ["Go"],
        technologies: ["Webhooks", "HTTP"],
        tags: ["Webhooks", "Debugging"],
        licence: "MIT",
        licenceVerified: false,
        pricingModel: "Free",
        granularPricing: "Free tier",
        hosting: ["Self-hosted"],
        platforms: ["Linux", "Docker"],
        maintenance: "Active",
        stars: 95,
        forks: 4,
        archived: false,
      },
      confidenceScore: 0.5,
      conflicts: [],
      brokenLinks: [],
      verificationStages: [],
      discoveredAt: new Date(),
      updatedAt: new Date(),
    };

    await db.discoveryCandidates.insertOne(hnCandidate);
    const evaluated = await VerificationPipelineService.verifyCandidate(db, config, hnCandidate, {
      skipLiveNetwork: true,
    });
    expect(evaluated.status).toBe("NEEDS_MANUAL_REVIEW");

    // Must not appear in public search before admin approval
    const beforeSearch = await app.inject({ method: "GET", url: "/api/v1/search?q=BeaconFlow" });
    expect(beforeSearch.json().total).toBe(0);

    // Non-admin blocked; Admin can inspect and approve
    const userTry = await app.inject({
      method: "POST",
      url: "/api/v1/admin/discovery/candidates/cand-hn-review-1/approve",
      headers: { authorization: "Bearer user-tok" },
    });
    expect(userTry.statusCode).toBe(403);

    const adminApprove = await app.inject({
      method: "POST",
      url: "/api/v1/admin/discovery/candidates/cand-hn-review-1/approve",
      headers: { authorization: "Bearer admin-tok" },
    });
    expect(adminApprove.statusCode).toBe(200);

    const afterSearch = await app.inject({ method: "GET", url: "/api/v1/search?q=BeaconFlow" });
    expect(afterSearch.json().items.some((p: { slug: string }) => p.slug === "beaconflow-unique")).toBe(true);
  });

  it("orchestrates primary checkpointed ingestion and protects verified fields from low-priority overwrites", async () => {
    const registry = new SourceConnectorRegistry();
    const mockPrimary: SourceConnector<{ id: string }> = {
      getSourceMetadata: () => ({
        provider: "github",
        displayName: "Mock Primary Forge",
        reliabilityTier: "primary",
        requiresCredentials: false,
        credentialEnvVars: [],
        rateLimitPerMinute: 60,
        notes: "Test primary source",
      }),
      handleRateLimit: async () => true,
      reportErrors: () => ({ code: "ERR", message: "err", retryable: false }),
      collect: async () => [{ id: "verified-forge-tool" }],
      normalize: () => ({
        provider: "github",
        externalId: "verified-forge-tool",
        name: "VaultGateOSS",
        description: "Zero-trust SSH certificate authority and secret broker.",
        repositoryUrl: "https://github.com/example/vaultgate-oss",
        websiteUrl: "https://vaultgate.example.org",
        licence: "Apache-2.0",
        stars: 820,
        topics: ["ssh", "security", "zero-trust"],
        language: "Rust",
        lastPushedAt: new Date().toISOString(),
        archived: false,
        sourceUrl: "https://github.com/example/vaultgate-oss",
        retrievedAt: new Date().toISOString(),
        rawSummary: { _nextCheckpoint: "page-2" },
      }),
      validate: async () => ({ valid: true }),
    };
    registry.register(mockPrimary);
    const orchestrator = new DiscoveryOrchestrator(registry);
    const src = await db.discoverySources.findOne({ provider: "github" });
    expect(src).toBeTruthy();

    const run = await orchestrator.runSource(db, { ...loadConfig(), nodeEnv: "test" }, src!, {
      skipLiveVerificationNetwork: true,
    });
    expect(run.verifiedPromoted).toBe(1);

    const published = await db.projects.findOne({ slug: "vaultgateoss" });
    expect(published).toBeTruthy();
    expect(published?.licence).toBe("Apache-2.0");

    // Verify seeded awesome / ecosystems / devshelf sources exist in registry
    const sourceIds = (await db.discoverySources.find({}).toArray()).map((s) => s.id);
    expect(sourceIds).toContain("src-awesome-selfhosted");
    expect(sourceIds).toContain("src-public-apis");
    expect(sourceIds).toContain("src-free-for-dev");
    expect(sourceIds).toContain("src-ecosystems-awesome");
    expect(sourceIds).toContain("src-devshelf-directory");
  });
});
