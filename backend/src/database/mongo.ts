import { Collection, Db, MongoClient } from "mongodb";
import type {
  AuditLogDocument,
  CategoryDocument,
  CollectionDocument,
  ConsentRecordDocument,
  DiscoveryCandidateDocument,
  DiscoveryEventDocument,
  DiscoveryJobDocument,
  DiscoverySourceDocument,
  InfrastructureDiagramDocument,
  IpAccessLogDocument,
  ListingReportDocument,
  ProjectChangeHistoryDocument,
  ProjectDocument,
  ProjectVerificationDocument,
  RankingSnapshotDocument,
  RawDiscoveryRecordDocument,
  ReviewDocument,
  SavedProjectDocument,
  SearchAnalyticsDocument,
  SourceEvidenceDocument,
  SubmissionDocument,
  TechnologyDocument,
  UserIdeaDocument,
  UserProfileDocument,
} from "./schemas.js";

export interface DatabaseContext {
  client: MongoClient;
  catalogClient?: MongoClient;
  db: Db;
  usersDb: Db;
  catalogDb: Db;
  // Catalog / Repos / Open-Source / Discovery DB collections
  projects: Collection<ProjectDocument>;
  categories: Collection<CategoryDocument>;
  technologies: Collection<TechnologyDocument>;
  discoveryEvents: Collection<DiscoveryEventDocument>;
  rankingSnapshots: Collection<RankingSnapshotDocument>;
  discoverySources: Collection<DiscoverySourceDocument>;
  discoveryCandidates: Collection<DiscoveryCandidateDocument>;
  rawDiscoveryRecords: Collection<RawDiscoveryRecordDocument>;
  searchAnalytics: Collection<SearchAnalyticsDocument>;
  discoveryJobs: Collection<DiscoveryJobDocument>;
  sourceEvidence: Collection<SourceEvidenceDocument>;
  projectVerifications: Collection<ProjectVerificationDocument>;
  projectChangeHistory: Collection<ProjectChangeHistoryDocument>;
  // Users / Saved Choices / IP Logs / Moderation DB collections
  submissions: Collection<SubmissionDocument>;
  reviews: Collection<ReviewDocument>;
  savedProjects: Collection<SavedProjectDocument>;
  collections: Collection<CollectionDocument>;
  userIdeas: Collection<UserIdeaDocument>;
  diagrams: Collection<InfrastructureDiagramDocument>;
  userProfiles: Collection<UserProfileDocument>;
  auditLogs: Collection<AuditLogDocument>;
  listingReports: Collection<ListingReportDocument>;
  consents: Collection<ConsentRecordDocument>;
  ipLogs: Collection<IpAccessLogDocument>;
}

export interface ConnectDatabaseOptions {
  catalogUri?: string;
  catalogDbName?: string;
}

export async function connectDatabase(
  uri: string,
  dbName: string,
  options: ConnectDatabaseOptions = {}
): Promise<DatabaseContext> {
  const client = new MongoClient(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
  });
  await client.connect();
  const usersDb = client.db(dbName);

  const targetCatalogUri = options.catalogUri?.trim() || uri;
  const targetCatalogDbName = options.catalogDbName?.trim() || dbName;
  const useSeparateClient = targetCatalogUri !== uri;

  let catalogClient: MongoClient | undefined;
  let catalogDb: Db;
  if (useSeparateClient) {
    catalogClient = new MongoClient(targetCatalogUri, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5000,
    });
    await catalogClient.connect();
    catalogDb = catalogClient.db(targetCatalogDbName);
  } else {
    catalogDb = client.db(targetCatalogDbName);
  }

  return {
    client,
    catalogClient,
    db: usersDb,
    usersDb,
    catalogDb,
    // Catalog / Repos / Open-Source / Discovery DB
    projects: catalogDb.collection<ProjectDocument>("projects"),
    categories: catalogDb.collection<CategoryDocument>("categories"),
    technologies: catalogDb.collection<TechnologyDocument>("technologies"),
    discoveryEvents: catalogDb.collection<DiscoveryEventDocument>("discovery_events"),
    rankingSnapshots: catalogDb.collection<RankingSnapshotDocument>("ranking_snapshots"),
    discoverySources: catalogDb.collection<DiscoverySourceDocument>("discovery_sources"),
    discoveryCandidates: catalogDb.collection<DiscoveryCandidateDocument>("discovery_candidates"),
    rawDiscoveryRecords: catalogDb.collection<RawDiscoveryRecordDocument>("raw_discovery_records"),
    searchAnalytics: catalogDb.collection<SearchAnalyticsDocument>("search_analytics"),
    discoveryJobs: catalogDb.collection<DiscoveryJobDocument>("discovery_jobs"),
    sourceEvidence: catalogDb.collection<SourceEvidenceDocument>("source_evidence"),
    projectVerifications: catalogDb.collection<ProjectVerificationDocument>("project_verifications"),
    projectChangeHistory: catalogDb.collection<ProjectChangeHistoryDocument>("project_change_history"),
    // Users / Saved Choices / IP Logs / Moderation DB
    submissions: usersDb.collection<SubmissionDocument>("submissions"),
    reviews: usersDb.collection<ReviewDocument>("reviews"),
    savedProjects: usersDb.collection<SavedProjectDocument>("saved_projects"),
    collections: usersDb.collection<CollectionDocument>("collections"),
    userIdeas: usersDb.collection<UserIdeaDocument>("user_ideas"),
    diagrams: usersDb.collection<InfrastructureDiagramDocument>("infrastructure_diagrams"),
    userProfiles: usersDb.collection<UserProfileDocument>("user_profiles"),
    auditLogs: usersDb.collection<AuditLogDocument>("audit_logs"),
    listingReports: usersDb.collection<ListingReportDocument>("listing_reports"),
    consents: usersDb.collection<ConsentRecordDocument>("consents"),
    ipLogs: usersDb.collection<IpAccessLogDocument>("ip_logs"),
  };
}

export async function closeDatabases(ctx: DatabaseContext): Promise<void> {
  await Promise.all([
    ctx.client.close(),
    ctx.catalogClient ? ctx.catalogClient.close() : Promise.resolve(),
  ]);
}
