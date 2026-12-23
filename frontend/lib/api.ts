import type {
  CategoryItem,
  CollectionItem,
  InfrastructureDiagramItem,
  Project,
  SearchResponse,
  SearchSuggestionsResponse,
  SubmissionItem,
  TrendingResponse,
  UserIdeaItem,
} from "@/types/discovery";
import { getStoredSession, refreshCentralToken } from "./orbit-auth";

let activeRefreshPromise: Promise<string | null> | null = null;

async function getValidAccessToken(explicitToken?: string | null): Promise<string | null | undefined> {
  if (explicitToken !== undefined) return explicitToken;
  const session = getStoredSession();
  if (!session) return undefined;
  // Refresh proactively if token expires within 30 seconds
  if (session.refreshToken && session.expiresAt - Date.now() < 30_000) {
    if (!activeRefreshPromise) {
      activeRefreshPromise = refreshCentralToken(session.refreshToken)
        .then((next) => next?.accessToken || null)
        .catch(() => null)
        .finally(() => {
          activeRefreshPromise = null;
        });
    }
    const refreshed = await activeRefreshPromise;
    if (refreshed) return refreshed;
  }
  return session.accessToken;
}

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001"
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(
  path: string,
  init?: RequestInit & { token?: string | null; _retried?: boolean }
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = await getValidAccessToken(init?.token);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  // Automatically refresh once on 401 if a refresh token exists
  if (res.status === 401 && !init?._retried && init?.token === undefined) {
    const session = getStoredSession();
    if (session?.refreshToken) {
      if (!activeRefreshPromise) {
        activeRefreshPromise = refreshCentralToken(session.refreshToken)
          .then((next) => next?.accessToken || null)
          .catch(() => null)
          .finally(() => {
            activeRefreshPromise = null;
          });
      }
      const nextToken = await activeRefreshPromise;
      if (nextToken) {
        return apiFetch<T>(path, { ...init, token: nextToken, _retried: true });
      }
      // Refresh token is expired/revoked — clear dead session cleanly
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.removeItem("orbit_discovery_auth");
        } catch {}
      }
    }
  }

  const text = await res.text();
  let parsed: Record<string, unknown> | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errObj = parsed?.error as { code?: string; message?: string } | undefined;
    throw new ApiError(
      res.status,
      errObj?.code || "API_ERROR",
      errObj?.message || (typeof parsed?.message === "string" ? parsed.message : `Request failed (${res.status})`)
    );
  }

  return (parsed ?? {}) as T;
}

export const discoveryApi = {
  search: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "" && v !== "All" && v !== "All tools") {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    return apiFetch<SearchResponse>(`/api/v1/search${qs ? `?${qs}` : ""}`);
  },

  suggestions: (q: string) =>
    apiFetch<SearchSuggestionsResponse>(`/api/v1/search/suggestions?q=${encodeURIComponent(q)}`),

  categories: () =>
    apiFetch<{
      categories: CategoryItem[];
      technologies: Array<{ slug: string; name: string; kind: string; projectCount: number }>;
    }>("/api/v1/categories"),

  trending: () => apiFetch<TrendingResponse>("/api/v1/trending"),

  projectBySlug: (slug: string) =>
    apiFetch<{ project: Project; related: Project[]; alternatives: Project[] }>(
      `/api/v1/projects/${encodeURIComponent(slug)}`
    ),

  recordEvent: (projectSlug: string, eventType: "view" | "save" | "outbound_click" | "search_hit") =>
    apiFetch<{ recorded: boolean }>("/api/v1/events", {
      method: "POST",
      body: JSON.stringify({ projectSlug, eventType }),
    }).catch(() => ({ recorded: false })),

  // User & Consent
  me: (token?: string) =>
    apiFetch<{
      user: { sub: string; email?: string; name?: string; role: "user" | "admin" };
      profile: {
        role: "user" | "admin";
        preferences: { defaultView: "grid" | "list"; preferredCategories: string[]; emailDigest: boolean };
        consent?: { accepted: boolean; termsVersion: string; privacyVersion: string; acceptedAt: string };
      } | null;
      stats: {
        savedCount: number;
        collectionsCount: number;
        ideasCount: number;
        diagramsCount: number;
        submissionsCount: number;
      };
    }>("/api/v1/me", { token }),

  recordConsent: (token?: string) =>
    apiFetch<{ recorded: boolean }>("/api/v1/auth/consent", {
      method: "POST",
      body: JSON.stringify({ accepted: true }),
      token,
    }),

  updateSettings: (body: {
    displayName?: string;
    preferences?: { defaultView?: "grid" | "list"; preferredCategories?: string[]; emailDigest?: boolean };
  }) =>
    apiFetch<{ profile: unknown }>("/api/v1/me/settings", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // Saved projects
  listSaved: (q = "") =>
    apiFetch<{ items: Project[]; savedSlugs: string[] }>(
      `/api/v1/saved${q ? `?q=${encodeURIComponent(q)}` : ""}`
    ),

  saveProject: (slug: string) =>
    apiFetch<{ saved: boolean; slug: string }>(`/api/v1/saved/${encodeURIComponent(slug)}`, {
      method: "POST",
    }),

  unsaveProject: (slug: string) =>
    apiFetch<{ saved: boolean; slug: string }>(`/api/v1/saved/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),

  // Collections
  listCollections: () => apiFetch<{ items: CollectionItem[] }>("/api/v1/collections"),
  getCollection: (id: string) =>
    apiFetch<{ collection: CollectionItem; projects: Project[] }>(`/api/v1/collections/${encodeURIComponent(id)}`),
  createCollection: (body: { name: string; description?: string }) =>
    apiFetch<{ collection: CollectionItem }>("/api/v1/collections", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCollection: (id: string, body: { name?: string; description?: string }) =>
    apiFetch<{ collection: CollectionItem }>(`/api/v1/collections/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteCollection: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/collections/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  addToCollection: (id: string, projectSlug: string) =>
    apiFetch<{ collection: CollectionItem }>(`/api/v1/collections/${encodeURIComponent(id)}/projects`, {
      method: "POST",
      body: JSON.stringify({ projectSlug }),
    }),
  removeFromCollection: (id: string, slug: string) =>
    apiFetch<{ collection: CollectionItem }>(
      `/api/v1/collections/${encodeURIComponent(id)}/projects/${encodeURIComponent(slug)}`,
      { method: "DELETE" }
    ),

  // Personal Ideas
  listIdeas: () => apiFetch<{ items: UserIdeaItem[] }>("/api/v1/ideas"),
  createIdea: (body: { title: string; description?: string; notes?: string; tags?: string[] }) =>
    apiFetch<{ idea: UserIdeaItem }>("/api/v1/ideas", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateIdea: (id: string, body: Partial<{ title: string; description: string; notes: string; tags: string[] }>) =>
    apiFetch<{ idea: UserIdeaItem }>(`/api/v1/ideas/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteIdea: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/ideas/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // Infrastructure Diagrams
  listDiagrams: () => apiFetch<{ items: InfrastructureDiagramItem[] }>("/api/v1/diagrams"),
  getDiagram: (id: string) =>
    apiFetch<{ diagram: InfrastructureDiagramItem }>(`/api/v1/diagrams/${encodeURIComponent(id)}`),
  createDiagram: (body: { name: string; description?: string }) =>
    apiFetch<{ diagram: InfrastructureDiagramItem }>("/api/v1/diagrams", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateDiagram: (id: string, body: Partial<InfrastructureDiagramItem>) =>
    apiFetch<{ diagram: InfrastructureDiagramItem }>(`/api/v1/diagrams/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteDiagram: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/diagrams/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // Submissions
  precheckSubmission: (body: { projectName?: string; repositoryUrl?: string; websiteUrl?: string }) =>
    apiFetch<{
      ok: boolean;
      safeUrls: { repositoryValid: boolean; websiteValid: boolean };
      duplicate: { slug: string; name: string } | null;
      warnings: string[];
    }>("/api/v1/submissions/precheck", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  submitProject: (body: Record<string, unknown>) =>
    apiFetch<{ submission: SubmissionItem }>("/api/v1/submissions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  submitReport: (body: {
    projectSlug?: string;
    kind: "incorrect_listing" | "abandoned" | "broken_link" | "contact";
    email?: string;
    subject: string;
    message: string;
  }) =>
    apiFetch<{ report: Record<string, unknown> }>("/api/v1/reports", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listMySubmissions: () => apiFetch<{ items: SubmissionItem[] }>("/api/v1/submissions/mine"),
  getSubmission: (id: string) =>
    apiFetch<{ submission: SubmissionItem; reviews: Array<{ decision: string; notes: string; createdAt: string }> }>(
      `/api/v1/submissions/${encodeURIComponent(id)}`
    ),
  updateSubmission: (
    id: string,
    body: Partial<{
      shortDescription: string;
      fullDescription: string;
      repositoryUrl: string;
      websiteUrl: string;
      documentationUrl: string;
      licence: string;
    }>
  ) =>
    apiFetch<{ submission: SubmissionItem }>(`/api/v1/submissions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // Admin
  adminOverview: () => apiFetch<{ metrics: Record<string, number>; recentAudit: Array<Record<string, unknown>> }>("/api/v1/admin/overview"),
  adminProjects: () => apiFetch<{ items: Array<Project & { status: string }> }>("/api/v1/admin/projects"),
  adminUpdateProject: (slug: string, body: Record<string, unknown>) =>
    apiFetch<{ project: Project }>(`/api/v1/admin/projects/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  adminDeleteProject: (slug: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/admin/projects/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),
  adminSubmissions: () => apiFetch<{ items: SubmissionItem[] }>("/api/v1/admin/submissions"),
  adminReviewSubmission: (id: string, body: { status: string; notes: string }) =>
    apiFetch<{ submission: SubmissionItem }>(`/api/v1/admin/submissions/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  adminUsers: () => apiFetch<{ items: Array<{ userId: string; email?: string; displayName?: string; role: "user" | "admin"; createdAt: string }> }>("/api/v1/admin/users"),
  adminSetUserRole: (userId: string, role: "user" | "admin") =>
    apiFetch<{ userId: string; role: string }>(`/api/v1/admin/users/${encodeURIComponent(userId)}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  adminCategories: () => apiFetch<{ items: CategoryItem[] }>("/api/v1/admin/categories"),
  adminSaveCategory: (body: Record<string, unknown>) =>
    apiFetch<{ category: CategoryItem }>("/api/v1/admin/categories", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  adminDeleteCategory: (slug: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/admin/categories/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),
  adminSources: () => apiFetch<{ sources: Array<Record<string, unknown>>; rawQueue: Array<Record<string, unknown>> }>("/api/v1/admin/sources"),
  adminCreateSource: (body: Record<string, unknown>) =>
    apiFetch<{ source: Record<string, unknown> }>("/api/v1/admin/sources", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  adminToggleSource: (id: string, status: "enabled" | "paused" | "disabled") =>
    apiFetch<{ id: string; status: string; enabled: boolean }>(`/api/v1/admin/sources/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  adminRunSource: (id: string) =>
    apiFetch<Record<string, unknown>>(`/api/v1/admin/sources/${encodeURIComponent(id)}/run`, {
      method: "POST",
    }),
  adminCandidates: (status?: string) =>
    apiFetch<{ candidates: Array<Record<string, unknown>>; jobs: Array<Record<string, unknown>> }>(
      `/api/v1/admin/discovery/candidates${status ? `?status=${encodeURIComponent(status)}` : ""}`
    ),
  adminApproveCandidate: (id: string, category?: string) =>
    apiFetch<{ action: string; project: Project | null }>(`/api/v1/admin/discovery/candidates/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: JSON.stringify(category ? { category } : {}),
    }),
  adminRejectCandidate: (id: string, reason: string) =>
    apiFetch<{ rejected: boolean }>(`/api/v1/admin/discovery/candidates/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  adminReverifyCandidate: (id: string) =>
    apiFetch<{ candidate: Record<string, unknown> }>(`/api/v1/admin/discovery/candidates/${encodeURIComponent(id)}/reverify`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  adminApproveRaw: (id: string) =>
    apiFetch<{ project: Project }>(`/api/v1/admin/discovery-records/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  adminRejectRaw: (id: string) =>
    apiFetch<{ rejected: boolean }>(`/api/v1/admin/discovery-records/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  adminAnalytics: () =>
    apiFetch<{
      topProjects: Array<{ slug: string; name: string; category: string; metrics: Project["metrics"] }>;
      topSearches: Array<{ _id: string; count: number; avgResults: number }>;
      eventsByType: Array<{ _id: string; count: number }>;
    }>("/api/v1/admin/analytics"),
  adminAuditLogs: () => apiFetch<{ items: Array<Record<string, unknown>> }>("/api/v1/admin/audit-logs"),
  adminReports: () => apiFetch<{ items: Array<Record<string, unknown>> }>("/api/v1/admin/reports"),
  adminUpdateReport: (id: string, status: "open" | "resolved" | "dismissed") =>
    apiFetch<{ id: string; status: string }>(`/api/v1/admin/reports/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  // Direct Central Auth Backend-Proxy (keeps users on Orbit Discover UI, zero external login redirect)
  authRecognizedMember: () =>
    apiFetch<{ recognized: boolean; maskedEmail?: string; displayName?: string }>(
      "/api/v1/auth/recognized-member",
      { method: "GET", token: null }
    ),
  authSsoOptions: (body?: { redirectUri?: string; state?: string; nonce?: string; codeChallenge?: string }) =>
    apiFetch<{
      tx: string | null;
      clientName: string;
      providers: Array<{ provider: string; label: string; enabled: boolean; start_url: string }>;
    }>("/api/v1/auth/sso-options", {
      method: "POST",
      token: null,
      body: JSON.stringify(body ?? {}),
    }),
  authLogin: (body: { email: string; password: string; redirectUri?: string; tx?: string }) =>
    apiFetch<{ access_token: string; id_token?: string; refresh_token?: string; expires_in: number }>(
      "/api/v1/auth/login",
      {
        method: "POST",
        token: null,
        body: JSON.stringify(body),
      }
    ),
  authRegister: (body: {
    email: string;
    password: string;
    displayName?: string;
    verifyRedirectUri?: string;
    tx?: string;
  }) =>
    apiFetch<{ message: string; email: string }>("/api/v1/auth/register", {
      method: "POST",
      token: null,
      body: JSON.stringify(body),
    }),
};
