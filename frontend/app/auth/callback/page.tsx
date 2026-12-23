"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { sanitizeNextPath } from "@/lib/config";
import { completePkceCallback } from "@/lib/orbit-auth";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const errParam = searchParams.get("error");
    const code = searchParams.get("code");
    const state = searchParams.get("state");

    if (errParam) {
      setError(searchParams.get("error_description") || errParam);
      return;
    }
    if (!code || !state) {
      setError("Missing OIDC authorization code or state.");
      return;
    }

    completePkceCallback(code, state)
      .then(async ({ returnTo }) => {
        let fallbackNext = returnTo;
        try {
          const storedNext = window.sessionStorage.getItem("orbit_discovery_auth_next");
          if (storedNext) {
            fallbackNext = storedNext;
            window.sessionStorage.removeItem("orbit_discovery_auth_next");
          }
          window.sessionStorage.setItem("orbit_discovery_show_welcome", "1");
        } catch {}
        await refreshUser();
        router.replace(sanitizeNextPath(fallbackNext, "/dashboard"));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Authentication callback failed.");
      });
  }, [searchParams, refreshUser, router]);

  return (
    <main className="auth-shell">
      <section className="auth-card glass-strong">
        <span className="eyebrow">ORBIT CENTRAL AUTH · CALLBACK</span>
        <h1 style={{ fontSize: "24px", margin: "10px 0 8px" }}>
          {error ? "Authentication error" : "Completing sign-in..."}
        </h1>
        {error ? (
          <>
            <div className="alert-box" style={{ marginBottom: "14px" }}>{error}</div>
            <Link className="btn btn-primary" href="/login">
              Try signing in again →
            </Link>
          </>
        ) : (
          <p className="auth-sub">Exchanging OIDC PKCE authorization code with Orbit Central Auth...</p>
        )}
      </section>
    </main>
  );
}

export default function OidcCallbackPage() {
  return (
    <Suspense fallback={<div className="auth-shell">Completing sign-in...</div>}>
      <CallbackContent />
    </Suspense>
  );
}
