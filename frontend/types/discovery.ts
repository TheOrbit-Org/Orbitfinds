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

export interface Project {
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
  screenshots: string[];
  latestRelease?: string;
  lastUpdatedAt?: string;
  verification: VerificationEvidence;
  metrics: ProjectMetrics;
  editorsPick: boolean;
  relevanceScore?: number;
  matchReasons?: string[];
}

export interface CategoryItem {
  slug: string;
  name: string;
  note: string;
  glyph: string;
  icon: string;
  description: string;
  featured: boolean;
  order: number;
  projectCount?: number;
}

export interface SearchSuggestionsResponse {
  projects: Array<{
    slug: string;
    name: string;
    category: string;
    kind: string;
    mark: string;
    color: string;
    tags: string[];
  }>;
  categories: Array<{ slug: string; name: string; note: string }>;
  technologies: Array<{ slug: string; name: string; kind: string }>;
  suggestedQueries: string[];
  popularSearches: string[];
}

export interface ExternalSearchResult {
  title: string;
  url: string;
  snippet: string;
  source: "external" | "github";
  verified: false;
  category?: string;
  licence?: string;
  stars?: number;
  language?: string;
  type?: string;
}

export interface SearchResponse {
  items: Project[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  query: string;
  mode: string;
  externalResults: ExternalSearchResult[];
}

export interface TrendingResponse {
  dailyHot: Project[];
  weeklyHighlights: Project[];
  monthlyPopular: Project[];
  risingProjects: Project[];
  editorsPicks: Project[];
  newThisWeek?: Project[];
}

export interface CollectionItem {
  id: string;
  userId: string;
  name: string;
  description: string;
  projectSlugs: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserIdeaItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  notes: string;
  linkedProjectSlugs: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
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

export interface InfrastructureDiagramItem {
  id: string;
  userId: string;
  name: string;
  description: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  createdAt: string;
  updatedAt: string;
}

export type SubmissionStatus =
  | "submitted"
  | "under_review"
  | "additional_info_required"
  | "approved"
  | "rejected";

export interface SubmissionItem {
  _id: string;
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
  reviewedAt?: string;
  publishedProjectSlug?: string;
  createdAt: string;
  updatedAt: string;
}
