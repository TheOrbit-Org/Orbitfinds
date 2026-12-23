import "dotenv/config";

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  mongoUri: string;
  mongoDbName: string;
  mongoUsersUri: string;
  mongoUsersDbName: string;
  mongoCatalogUri: string;
  mongoCatalogDbName: string;
  orbitAuthIssuer: string;
  orbitAuthJwksUri: string;
  orbitAuthAudience: string;
  corsAllowedOrigins: string[];
  githubToken: string;
  githubClientId: string;
  githubClientSecret: string;
  gitlabToken: string;
  llmProviderUrl: string;
  llmApiKey: string;
  llmModel: string;
  externalSearchUrl: string;
  externalSearchApiKey: string;
  webhookHmacSecret: string;
  adminUserSubs: string[];
  adminEmails: string[];
  termsVersion: string;
  privacyVersion: string;
}

function splitCsv(raw: string | undefined, fallback: string[] = []): string[] {
  if (!raw || !raw.trim()) return fallback;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadConfig(): AppConfig {
  const issuer = (process.env.ORBIT_AUTH_ISSUER || "http://localhost:9000").replace(/\/+$/, "");
  const defaultMongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/orbit_discovery";
  const defaultMongoDbName = process.env.MONGODB_DB_NAME || "orbit_discovery";
  return {
    port: Number(process.env.PORT || 4001),
    host: process.env.HOST || "0.0.0.0",
    nodeEnv: process.env.NODE_ENV || "development",
    mongoUri: defaultMongoUri,
    mongoDbName: defaultMongoDbName,
    mongoUsersUri: process.env.MONGODB_USERS_URI || defaultMongoUri,
    mongoUsersDbName: process.env.MONGODB_USERS_DB_NAME || defaultMongoDbName,
    mongoCatalogUri: process.env.MONGODB_CATALOG_URI || defaultMongoUri,
    mongoCatalogDbName: process.env.MONGODB_CATALOG_DB_NAME || defaultMongoDbName,
    orbitAuthIssuer: issuer,
    orbitAuthJwksUri: process.env.ORBIT_AUTH_JWKS_URI || `${issuer}/oauth2/jwks`,
    orbitAuthAudience: process.env.ORBIT_AUTH_AUDIENCE || "orbit-web-spa",
    corsAllowedOrigins: splitCsv(process.env.CORS_ALLOWED_ORIGINS, [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3003",
    ]),
    githubToken: process.env.GITHUB_TOKEN || "",
    githubClientId: process.env.GITHUB_CLIENT_ID || process.env.ORBIT_GITHUB_CLIENT_ID || "",
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET || process.env.ORBIT_GITHUB_CLIENT_SECRET || "",
    gitlabToken: process.env.GITLAB_TOKEN || "",
    llmProviderUrl: process.env.LLM_PROVIDER_URL || "",
    llmApiKey: process.env.LLM_API_KEY || "",
    llmModel: process.env.LLM_MODEL || "gpt-4o-mini",
    externalSearchUrl: process.env.EXTERNAL_SEARCH_URL || "",
    externalSearchApiKey: process.env.EXTERNAL_SEARCH_API_KEY || "",
    webhookHmacSecret: process.env.WEBHOOK_HMAC_SECRET || "dev-webhook-secret",
    adminUserSubs: splitCsv(process.env.ADMIN_USER_SUBS),
    adminEmails: splitCsv(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
    termsVersion: process.env.TERMS_VERSION || "2026-12-01",
    privacyVersion: process.env.PRIVACY_VERSION || "2026-12-01",
  };
}
