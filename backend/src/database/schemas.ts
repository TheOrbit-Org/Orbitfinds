export type ProjectType = "OSS" | "AI" | "API" | "Tool" | "Service" | "Extension";
export type PricingModel = "Free" | "Freemium" | "Paid";
export type HostingModel = "Cloud" | "Self-hosted" | "Local";
export type MaintenanceStatus = "Active" | "Recently updated" | "Archived";
export type SourcePlatform = "GitHub" | "GitLab" | "Official website";
export type CardColor = "violet" | "orange" | "green" | "blue" | "coral" | "amber" | "lilac";

export interface VerificationEvidence {
  repositoryVerified: boolean;
  officialWebsiteChecked: boolean;
  licenceChecked: boolean;
  maintainerOwnershipVerified: boolean;
  maintenanceChecked: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
  notes?: string;
}

export interface ProjectMetrics {
  stars: number;
  forks: number;
  views: number;
  saves: number;
  outboundClicks: number;
  searchHits: number;
  trendScoreDaily: number;
  trendScoreWeekly: number;
  trendScoreMonthly: number;
  risingScore: number;
  dataQualityScore: number;
}

export interface ProjectDocument {
  _id?: string;
  slug: string;
  name: string;
  mark: string;
  color: CardColor;
  kind: string;
  type: ProjectType;
  category: string;
  categories: string[];
  shortDescription: string;
  fullDescription: string;
  features: string[];
  useCases: string[];
  keywords: string[];
  tags: string[];
  technologies: string[];
  languages: string[];
  alternativesTo: string[];
  licence: string;
  pricing: PricingModel;
  hosting: HostingModel[];
  platforms: string[];
  maintenance: MaintenanceStatus;
  source: SourcePlatform;
  website?: string;
  repository?: string;
  repositoryName?: string;
  gitlabRepository?: string;
  documentationUrl?: string;
  logoUrl?: string;
  screenshots: string[];
  latestRelease?: string;
  lastUpdatedAt?: string;
  normalizedWebsiteKey?: string | null;
  normalizedRepoKey?: string | null;
  searchNgrams: string[];
  verification: VerificationEvidence;
  metrics: ProjectMetrics;
  editorsPick: boolean;
  founder_nominated?: boolean;
  discovery_source?: string;
  curation_status?: "pending_review" | "under_review" | "verified" | "caution" | "warning" | "rejected";
  security_status?: "VERIFIED" | "CAUTION" | "WARNING" | "UNDER_REVIEW" | "REJECTED";
  status: "published" | "archived" | "draft";
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDocument {
  _id?: string;
  slug: string;
  name: string;
  note: string;
  glyph: string;
  icon: string;
  description: string;
  featured: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TechnologyDocument {
  _id?: string;
  slug: string;
  name: string;
  kind: "language" | "framework" | "runtime" | "platform";
  projectCount: number;
  createdAt: Date;
}

export type SubmissionStatus =
  | "submitted"
  | "under_review"
  | "additional_info_required"
  | "approved"
  | "rejected";

export interface SubmissionDocument {
  _id?: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  projectName: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  documentationUrl?: string;
  category: string;
  type: ProjectType;
  technologies: string[];
  languages: string[];
  licence: string;
  pricing: PricingModel;
  hosting: HostingModel[];
  platforms: string[];
  screenshots: string[];
  status: SubmissionStatus;
  reviewerNotes?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  publishedProjectSlug?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewDocument {
  _id?: string;
  submissionId: string;
  reviewerSub: string;
  decision: SubmissionStatus;
  notes: string;
  createdAt: Date;
}

export interface SavedProjectDocument {
  _id?: string;
  userId: string;
  projectSlug: string;
  createdAt: Date;
}

export interface CollectionDocument {
  _id?: string;
  id: string;
  userId: string;
  name: string;
  description: string;
  projectSlugs: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserIdeaDocument {
  _id?: string;
  id: string;
  userId: string;
  title: string;
  description: string;
  notes: string;
  linkedProjectSlugs: string[];
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DiagramNode {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data: { label: string; kind?: string; projectSlug?: string; notes?: string };
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface InfrastructureDiagramDocument {
  _id?: string;
  id: string;
  userId: string;
  name: string;
  description: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DiscoveryEventDocument {
  _id?: string;
  projectSlug: string;
  eventType: "view" | "save" | "outbound_click" | "search_hit";
  fingerprintHash: string;
  userId?: string;
  createdAt: Date;
}

export interface RankingSnapshotDocument {
  _id?: string;
  window: "daily" | "weekly" | "monthly" | "rising";
  projectSlugs: string[];
  computedAt: Date;
}

export type DiscoveryProviderType =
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
  | "instagram"
  | "curated";

export type SourceStatus = "enabled" | "disabled" | "paused" | "failed" | "rate_limited";
export type SourceReliabilityTier = "primary" | "secondary" | "discovery_only";
export type CandidateStatus =
  | "DISCOVERED"
  | "ENRICHING"
  | "PENDING_VERIFICATION"
  | "NEEDS_MANUAL_REVIEW"
  | "VERIFIED"
  | "REJECTED"
  | "STALE"
  | "UNAVAILABLE";

export type GranularPricingKind =
  | "Open source"
  | "Source available"
  | "Freeware"
  | "Free tier"
  | "Freemium"
  | "Paid"
  | "Unknown pricing";

export interface DiscoverySourceDocument {
  _id?: string;
  id: string;
  name: string;
  provider: DiscoveryProviderType;
  sourceType?: "curated_repo" | "directory_api" | "forge_api" | "community" | "rss" | "web_search";
  reliabilityTier?: SourceReliabilityTier;
  queryOrUrl: string;
  defaultCategory: string;
  enabled: boolean;
  status?: SourceStatus;
  rateLimitPerMinute?: number;
  checkpoint?: string;
  lastRunAt?: Date;
  lastSuccessAt?: Date;
  lastStatus?: string;
  lastIngestedCount?: number;
  stats?: {
    totalRuns: number;
    totalDiscovered: number;
    totalVerified: number;
    totalRejected: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface RawDiscoveryRecordDocument {
  _id?: string;
  id: string;
  sourceId: string;
  provider: DiscoveryProviderType;
  externalId: string;
  name: string;
  description: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  normalizedRepoKey?: string | null;
  normalizedWebsiteKey?: string | null;
  licence?: string;
  stars: number;
  topics: string[];
  language?: string;
  lastPushedAt?: string;
  duplicateOfSlug?: string | null;
  reviewStatus: "pending" | "approved" | "rejected" | "duplicate";
  rawPayloadSummary: Record<string, unknown>;
  ingestedAt: Date;
}

export interface UserProfileDocument {
  _id?: string;
  userId: string;
  email?: string;
  displayName?: string;
  role: "user" | "admin";
  preferences: {
    defaultView: "grid" | "list";
    preferredCategories: string[];
    emailDigest: boolean;
  };
  consent?: {
    accepted: boolean;
    termsVersion: string;
    privacyVersion: string;
    acceptedAt: Date;
  };
  lastDeviceHash?: string;
  lastIp?: string;
  lastSeenAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IpAccessLogDocument {
  _id?: string;
  ip: string;
  userAgent?: string;
  deviceHash?: string;
  method: string;
  path: string;
  statusCode?: number;
  event: string;
  userId?: string;
  userEmail?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface AuditLogDocument {
  _id?: string;
  actorSub: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: Date;
}

export interface SearchAnalyticsDocument {
  _id?: string;
  query: string;
  normalizedQuery: string;
  mode: "exact" | "keyword" | "typo" | "intent" | "category" | "technology";
  resultCount: number;
  usedLlm: boolean;
  createdAt: Date;
}

export interface ListingReportDocument {
  _id?: string;
  id: string;
  projectSlug?: string;
  kind: "incorrect_listing" | "abandoned" | "broken_link" | "contact";
  email?: string;
  subject: string;
  message: string;
  reporterSub?: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: Date;
  updatedAt: Date;
}

export interface ConsentRecordDocument {
  _id?: string;
  userId: string;
  accepted: boolean;
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: Date;
}

export interface DiscoveryJobDocument {
  _id?: string;
  id: string;
  sourceId: string;
  provider: string;
  jobType?: "scheduled" | "manual" | "verification_sweep";
  startedAt: Date;
  completedAt: Date;
  projectsFound: number;
  projectsUpdated: number;
  recordsVerified?: number;
  recordsRejected?: number;
  duplicates: number;
  failedRequests: number;
  rateLimitEvents: number;
  checkpoint?: string;
  status: "completed" | "failed" | "rate_limited";
  errorSummary?: string;
}

export interface VerificationStageOutcome {
  stage:
    | "candidate_validation"
    | "url_validation"
    | "repository_verification"
    | "official_source_verification"
    | "licence_verification"
    | "pricing_verification"
    | "maintenance_verification"
    | "cross_source_verification"
    | "final_decision";
  passed: boolean;
  details: string;
  checkedAt: string;
}

export interface DiscoveryCandidateDocument {
  _id?: string;
  id: string;
  sourceId: string;
  provider: DiscoveryProviderType;
  reliabilityTier: SourceReliabilityTier;
  externalId: string;
  sourceUrl: string;
  status: CandidateStatus;
  raw: Record<string, unknown>;
  normalized: {
    name: string;
    slug: string;
    shortDescription: string;
    fullDescription?: string | null;
    repositoryUrl?: string | null;
    websiteUrl?: string | null;
    documentationUrl?: string | null;
    category: string;
    categories: string[];
    type: ProjectType;
    languages: string[];
    technologies: string[];
    tags: string[];
    licence: string;
    licenceVerified: boolean;
    pricingModel: PricingModel;
    granularPricing: GranularPricingKind;
    pricingSourceUrl?: string | null;
    hosting: HostingModel[];
    platforms: string[];
    maintenance: MaintenanceStatus;
    stars: number;
    forks: number;
    openIssues?: number | null;
    latestRelease?: string | null;
    lastPushedAt?: string | null;
    archived: boolean;
    defaultBranch?: string | null;
    owner?: string | null;
  };
  normalizedRepoKey?: string | null;
  normalizedWebsiteKey?: string | null;
  duplicateOfSlug?: string | null;
  confidenceScore: number;
  conflicts: string[];
  brokenLinks: string[];
  rejectionReason?: string | null;
  verificationStages: VerificationStageOutcome[];
  publishedSlug?: string | null;
  discoveredAt: Date;
  lastVerifiedAt?: Date;
  updatedAt: Date;
}

export interface SourceEvidenceDocument {
  _id?: string;
  id: string;
  sourceId: string;
  provider: string;
  externalId: string;
  sourceUrl: string;
  candidateName: string;
  classifiedCategory: string;
  classifierConfidence: number;
  retrievedAt: Date;
  lastCheckedAt: Date;
}

export interface ProjectVerificationDocument {
  _id?: string;
  id: string;
  projectSlug: string;
  repositoryChecked: boolean;
  officialWebsiteChecked: boolean;
  documentationChecked: boolean;
  licenceChecked: boolean;
  maintenanceChecked: boolean;
  brokenLinks: string[];
  conflicts: string[];
  stale: boolean;
  archived: boolean;
  evidenceSummary: string;
  checkedAt: Date;
}

export interface ProjectChangeHistoryDocument {
  _id?: string;
  id: string;
  projectSlug: string;
  source: string;
  diffs: Array<{ field: string; previousValue: unknown; newValue: unknown }>;
  recordedAt: Date;
}
