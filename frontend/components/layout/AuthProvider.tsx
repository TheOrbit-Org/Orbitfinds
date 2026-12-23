"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";
import {
  centralAuthClient,
  consumePendingConsent,
  getStoredSession,
  refreshCentralToken,
  saveDeviceMemberHint,
  saveStoredSession,
  startCentralOidcLogin,
  type StoredAuthSession,
} from "@/lib/orbit-auth";

export interface ToastItem {
  id: string;
  tone: "info" | "success" | "error";
  message: string;
}

interface AuthContextValue {
  session: StoredAuthSession | null;
  role: "user" | "admin";
  loading: boolean;
  savedSlugs: string[];
  refreshUser: () => Promise<void>;
  toggleSaved: (slug: string) => Promise<void>;
  login: (returnTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  notify: (message: string, tone?: "info" | "success" | "error") => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [role, setRole] = useState<"user" | "admin">("user");
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: "info" | "success" | "error" = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshUser = useCallback(async () => {
    let current = getStoredSession();
    if (!current) {
      setSession(null);
      setRole("user");
      setSavedSlugs([]);
      setLoading(false);
      return;
    }

    if (current.expiresAt < Date.now() + 15_000 && current.refreshToken) {
      const refreshed = await refreshCentralToken(current.refreshToken).catch(() => null);
      if (refreshed) {
        current = refreshed;
      }
    }

    setSession(current);
    saveDeviceMemberHint({ email: current.email, name: current.name });
    try {
      if (consumePendingConsent()) {
        await discoveryApi.recordConsent(current.accessToken).catch(() => {});
      }
      const [meRes, savedRes] = await Promise.all([
        discoveryApi.me(current.accessToken),
        discoveryApi.listSaved().catch(() => ({ items: [], savedSlugs: [] })),
      ]);
      setRole(meRes.user.role);
      setSavedSlugs(savedRes.savedSlugs || []);
    } catch {
      // Backend might be unreachable or token expired
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Keep session silently refreshed every 4 min (and when returning to the tab) so tokens never expire mid-work
  useEffect(() => {
    if (!session?.refreshToken) return;
    let cancelled = false;

    async function keepAlive() {
      const current = getStoredSession();
      if (!current?.refreshToken) return;
      if (current.expiresAt - Date.now() > 180_000) return;
      const next = await refreshCentralToken(current.refreshToken).catch(() => null);
      if (next && !cancelled) {
        setSession(next);
      }
    }

    const timer = window.setInterval(() => {
      void keepAlive();
    }, 60_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void keepAlive();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [session?.refreshToken]);

  const toggleSaved = useCallback(
    async (slug: string) => {
      if (!session) {
        notify("Sign in with Orbit to save projects to your workspace.", "info");
        return;
      }
      const isSaved = savedSlugs.includes(slug);
      setSavedSlugs((prev) => (isSaved ? prev.filter((s) => s !== slug) : [...prev, slug]));
      try {
        if (isSaved) {
          await discoveryApi.unsaveProject(slug);
          notify("Removed from saved projects.", "info");
        } else {
          await discoveryApi.saveProject(slug);
          void discoveryApi.recordEvent(slug, "save");
          notify("Saved to your workspace.", "success");
        }
      } catch (err) {
        setSavedSlugs((prev) => (isSaved ? [...prev, slug] : prev.filter((s) => s !== slug)));
        notify(err instanceof Error ? err.message : "Could not update saved state.", "error");
      }
    },
    [session, savedSlugs, notify]
  );

  const login = useCallback(async (returnTo = "/dashboard") => {
    await startCentralOidcLogin({ returnTo });
  }, []);

  const logout = useCallback(async () => {
    const idTokenHint = session?.idToken;
    saveStoredSession(null);
    setSession(null);
    setRole("user");
    setSavedSlugs([]);
    try {
      await centralAuthClient.logoutCentralSession();
    } catch {
      // Proceed to OIDC logout URL if central session endpoint is unreachable
    }
    window.location.assign(centralAuthClient.buildOidcLogoutUrl(idTokenHint));
  }, [session?.idToken]);

  return (
    <AuthContext.Provider
      value={{ session, role, loading, savedSlugs, refreshUser, toggleSaved, login, logout, notify }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item toast-${t.tone}`}>
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
