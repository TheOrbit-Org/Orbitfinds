// Orbit Central Auth frontend-only integration against C:\Orbitcloudauthback endpoints.
// Uses Public OIDC Authorization Code + PKCE (S256) and Transaction-Bound Auth Continuation API.

export const ORBIT_AUTH_ISSUER = (
  process.env.NEXT_PUBLIC_ORBIT_AUTH_ISSUER || "http://localhost:9000"
).replace(/\/+$/, "");

export const ORBIT_AUTH_CLIENT_ID =
  process.env.NEXT_PUBLIC_ORBIT_AUTH_CLIENT_ID || "orbit-web-spa";

export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000")
).replace(/\/+$/, "");

export const OIDC_REDIRECT_URI = `${APP_URL}/auth/callback`;

const PKCE_STORAGE_KEY = "orbit_discovery_pkce";
const SESSION_STORAGE_KEY = "orbit_discovery_auth";
const PENDING_CONSENT_KEY = "orbit_discovery_pending_consent";
const DEVICE_MEMBER_KEY = "orbit_device_member";

export interface DeviceMemberHint {
  email?: string;
  name?: string;
  updatedAt: string;
}

export function saveDeviceMemberHint(hint: { email?: string; name?: string }): void {
  if (typeof window === "undefined") return;
  if (!hint.email && !hint.name) return;
  try {
    window.localStorage.setItem(
      DEVICE_MEMBER_KEY,
      JSON.stringify({ email: hint.email, name: hint.name, updatedAt: new Date().toISOString() })
    );
  } catch {}
}

export function getDeviceMemberHint(): DeviceMemberHint | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEVICE_MEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceMemberHint;
    if (!parsed.email && !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface CentralTransactionInfo {
  client_id: string;
  client_name: string;
  scopes: string[];
  providers: Array<{
    provider: "google" | "github";
    label: string;
    enabled: boolean;
    start_url: string;
  }>;
  expires_in_seconds: number;
}

export interface CentralAccountProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  display_name: string;
  avatar_url?: string | null;
  status: string;
  remaining_recovery_codes: number;
  created_at: string;
}

export interface CentralSessionItem {
  id: string;
  device_label: string;
  ip_masked: string;
  current: boolean;
  active: boolean;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at?: string | null;
  revocation_reason?: string | null;
}

export interface ConnectedIdentityResponse {
  providers: Array<{
    provider: string;
    label: string;
    configured: boolean;
    linked: boolean;
    external_email?: string | null;
    linked_at?: string | null;
  }>;
}

export interface StoredAuthSession {
  accessToken: string;
  idToken?: string;
  refreshToken?: string;
  expiresAt: number;
  sub: string;
  email?: string;
  name?: string;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomVerifier(byteLength = 48): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function sha256Base64Url(plain: string): Promise<string> {
  const encoded = new TextEncoder().encode(plain);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

export function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return {};
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getStoredSession(): StoredAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuthSession;
    if (!parsed.accessToken || !parsed.sub) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredAuthSession | null): void {
  if (typeof window === "undefined") return;
  if (!session) {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function setPendingConsent(accepted: boolean): void {
  if (typeof window === "undefined") return;
  if (accepted) {
    window.localStorage.setItem(
      PENDING_CONSENT_KEY,
      JSON.stringify({ accepted: true, timestamp: new Date().toISOString() })
    );
  } else {
    window.localStorage.removeItem(PENDING_CONSENT_KEY);
  }
}

export function consumePendingConsent(): boolean {
  if (typeof window === "undefined") return false;
  const val = window.localStorage.getItem(PENDING_CONSENT_KEY);
  if (!val) return false;
  window.localStorage.removeItem(PENDING_CONSENT_KEY);
  return true;
}

export async function preparePkceTransaction(returnTo = "/dashboard"): Promise<{
  state: string;
  nonce: string;
  codeChallenge: string;
}> {
  const state = randomVerifier(24);
  const nonce = randomVerifier(24);
  const codeVerifier = randomVerifier(48);
  const codeChallenge = await sha256Base64Url(codeVerifier);

  window.sessionStorage.setItem(
    PKCE_STORAGE_KEY,
    JSON.stringify({
      state,
      nonce,
      codeVerifier,
      returnTo,
    })
  );

  return { state, nonce, codeChallenge };
}

/**
 * Initiates an OIDC Authorization Code + PKCE S256 login flow on Orbit Central Auth.
 * Central Auth creates an AuthTransaction (`tx`) and redirects back to `/login?tx=...`.
 */
export async function startCentralOidcLogin(options?: { promptNone?: boolean; returnTo?: string }): Promise<void> {
  const { state, nonce, codeChallenge } = await preparePkceTransaction(options?.returnTo || "/dashboard");

  const url = new URL(`${ORBIT_AUTH_ISSUER}/oauth2/authorize`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", ORBIT_AUTH_CLIENT_ID);
  url.searchParams.set("redirect_uri", OIDC_REDIRECT_URI);
  url.searchParams.set("scope", "openid profile email offline_access");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  if (options?.promptNone) {
    url.searchParams.set("prompt", "none");
  }

  window.location.assign(url.toString());
}

/**
 * Exchanges OIDC authorization code + PKCE code_verifier at `/oauth2/token`.
 */
export async function completePkceCallback(code: string, state: string): Promise<{
  session: StoredAuthSession;
  returnTo: string;
}> {
  const raw = window.sessionStorage.getItem(PKCE_STORAGE_KEY);
  if (!raw) {
    throw new Error("Missing PKCE login state. Please start sign-in again.");
  }
  const saved = JSON.parse(raw) as {
    state: string;
    nonce: string;
    codeVerifier: string;
    returnTo?: string;
  };
  if (saved.state !== state) {
    throw new Error("OIDC state mismatch. Please retry sign-in.");
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: ORBIT_AUTH_CLIENT_ID,
    code,
    redirect_uri: OIDC_REDIRECT_URI,
    code_verifier: saved.codeVerifier,
  });

  const res = await fetch(`${ORBIT_AUTH_ISSUER}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = (await res.json()) as {
    access_token?: string;
    id_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Token exchange failed.");
  }

  window.sessionStorage.removeItem(PKCE_STORAGE_KEY);

  const claims = decodeJwtPayload(data.id_token || data.access_token);
  const sub = String(claims.sub || "");
  if (!sub) {
    throw new Error("Orbit Central Auth token missing subject claim.");
  }

  const expMs =
    typeof claims.exp === "number" ? claims.exp * 1000 : Date.now() + (data.expires_in || 600) * 1000;
  const session: StoredAuthSession = {
    accessToken: data.access_token,
    idToken: data.id_token,
    refreshToken: data.refresh_token,
    expiresAt: expMs,
    sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
  };
  saveStoredSession(session);
  return { session, returnTo: saved.returnTo || "/dashboard" };
}

export async function refreshCentralToken(refreshToken: string): Promise<StoredAuthSession | null> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: ORBIT_AUTH_CLIENT_ID,
    refresh_token: refreshToken,
  });
  const res = await fetch(`${ORBIT_AUTH_ISSUER}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    access_token?: string;
    id_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) return null;
  const claims = decodeJwtPayload(data.id_token || data.access_token);
  const expMs =
    typeof claims.exp === "number" ? claims.exp * 1000 : Date.now() + (data.expires_in || 600) * 1000;
  const next: StoredAuthSession = {
    accessToken: data.access_token,
    idToken: data.id_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresAt: expMs,
    sub: String(claims.sub || ""),
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
  };
  saveStoredSession(next);
  return next;
}

async function centralAuthFetch<T>(path: string, init?: RequestInit, bearerToken?: string): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }
  if (bearerToken) {
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }

  const res = await fetch(`${ORBIT_AUTH_ISSUER}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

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
    const msg =
      (parsed && typeof parsed.message === "string" && parsed.message) ||
      (parsed && typeof parsed.detail === "string" && parsed.detail) ||
      (parsed && typeof parsed.error === "string" && parsed.error) ||
      `Central Auth request failed (${res.status}).`;
    throw new Error(msg);
  }
  return (parsed ?? {}) as T;
}

export const centralAuthClient = {
  describeTransaction: (tx: string) =>
    centralAuthFetch<CentralTransactionInfo>(
      `/api/v1/auth/transactions/${encodeURIComponent(tx)}`
    ),

  loginWithTransaction: (body: { tx: string; email: string; password: string }) =>
    centralAuthFetch<{ authenticated: boolean; continue_url: string; expires_in_seconds: number }>(
      "/api/v1/auth/transactions/login",
      { method: "POST", body: JSON.stringify(body) }
    ),

  logoutCentralSession: () =>
    centralAuthFetch<{ message: string }>("/api/v1/auth/logout", { method: "POST" }),

  buildOidcLogoutUrl: (idTokenHint?: string) => {
    const url = new URL(`${ORBIT_AUTH_ISSUER}/connect/logout`);
    if (idTokenHint) url.searchParams.set("id_token_hint", idTokenHint);
    url.searchParams.set("post_logout_redirect_uri", `${APP_URL}/`);
    return url.toString();
  },

  register: (body: {
    email: string;
    password: string;
    display_name?: string;
    tx?: string;
  }) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/register", {
      method: "POST",
      body: JSON.stringify({
        ...body,
        client_id: ORBIT_AUTH_CLIENT_ID,
        verify_redirect_uri: `${APP_URL}/verify`,
      }),
    }),

  verifyEmail: (token: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  resendVerification: (email: string, tx?: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/verify-email/resend", {
      method: "POST",
      body: JSON.stringify({
        email,
        tx: tx || undefined,
        client_id: ORBIT_AUTH_CLIENT_ID,
        redirect_uri: `${APP_URL}/verify`,
      }),
    }),

  requestPasswordReset: (email: string, tx?: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/password-reset/request", {
      method: "POST",
      body: JSON.stringify({
        email,
        tx: tx || undefined,
        client_id: ORBIT_AUTH_CLIENT_ID,
        redirect_uri: `${APP_URL}/reset-password`,
      }),
    }),

  confirmPasswordReset: (token: string, newPassword: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify({ token, new_password: newPassword }),
    }),

  recoverWithCode: (email: string, recoveryCode: string, newPassword: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/account/recovery/verify", {
      method: "POST",
      body: JSON.stringify({
        email,
        recovery_code: recoveryCode,
        new_password: newPassword,
      }),
    }),

  getProfile: (token: string) =>
    centralAuthFetch<CentralAccountProfile>("/api/v1/account/me", { method: "GET" }, token),

  updateProfile: (token: string, body: { display_name?: string; avatar_url?: string }) =>
    centralAuthFetch<CentralAccountProfile>(
      "/api/v1/account/me",
      { method: "PATCH", body: JSON.stringify(body) },
      token
    ),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    centralAuthFetch<{ message: string }>(
      "/api/v1/account/password/change",
      {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      },
      token
    ),

  regenerateRecoveryCodes: (token: string) =>
    centralAuthFetch<{ codes: string[]; note: string }>(
      "/api/v1/account/recovery-codes/regenerate",
      { method: "POST" },
      token
    ),

  listIdentities: (token: string) =>
    centralAuthFetch<ConnectedIdentityResponse>("/api/v1/account/identities", { method: "GET" }, token),

  startLinkIdentity: (token: string, provider: string) =>
    centralAuthFetch<{ authorization_url: string }>(
      `/api/v1/account/identities/${encodeURIComponent(provider)}/link`,
      { method: "POST" },
      token
    ),

  unlinkIdentity: (token: string, provider: string) =>
    centralAuthFetch<ConnectedIdentityResponse>(
      `/api/v1/account/identities/${encodeURIComponent(provider)}`,
      { method: "DELETE" },
      token
    ),

  listSessions: (token: string) =>
    centralAuthFetch<{ sessions: CentralSessionItem[] }>("/api/v1/sessions", { method: "GET" }, token),

  revokeSession: (token: string, sessionId: string) =>
    centralAuthFetch<{ message: string }>(
      `/api/v1/sessions/${encodeURIComponent(sessionId)}`,
      { method: "DELETE" },
      token
    ),

  revokeOtherSessions: (token: string) =>
    centralAuthFetch<{ message: string }>("/api/v1/sessions/revoke-others", { method: "POST" }, token),
};
