"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CentralSsoPanel } from "@/components/auth/CentralSsoPanel";
import { PasswordField } from "@/components/auth/PasswordField";
import { useAuth } from "@/components/layout/AuthProvider";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { ApiError, discoveryApi } from "@/lib/api";
import { PRODUCT_NAME, sanitizeNextPath } from "@/lib/config";
import {
  decodeJwtPayload,
  OIDC_REDIRECT_URI,
  saveDeviceMemberHint,
  saveStoredSession,
  setPendingConsent,
} from "@/lib/orbit-auth";

const ERROR_MESSAGES: Record<string, string> = {
  provider_denied: "External sign-in was cancelled. Try again or use your Orbit email and password.",
  account_exists_link_required:
    "An Orbit account already exists for that email. Sign in with your password first, then link your provider.",
  account_unavailable: "This Orbit account is currently unavailable.",
};

const NEXT_STORAGE_KEY = "orbit_discovery_auth_next";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, refreshUser, notify } = useAuth();

  const tx = searchParams.get("tx")?.trim() || "";
  const urlError = searchParams.get("error")?.trim() || "";
  const prefilledEmail = searchParams.get("email")?.trim() || "";
  const rawNext = searchParams.get("next");

  const [safeNext, setSafeNext] = useState("/dashboard");
  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? ERROR_MESSAGES[urlError] || "Unable to complete sign-in." : null
  );

  useEffect(() => {
    if (prefilledEmail) setEmail(prefilledEmail);
  }, [prefilledEmail]);

  useEffect(() => {
    if (rawNext) {
      const sanitized = sanitizeNextPath(rawNext, "/dashboard");
      setSafeNext(sanitized);
      try {
        window.sessionStorage.setItem(NEXT_STORAGE_KEY, sanitized);
      } catch {}
    } else {
      try {
        const stored = window.sessionStorage.getItem(NEXT_STORAGE_KEY);
        if (stored) setSafeNext(sanitizeNextPath(stored, "/dashboard"));
      } catch {}
    }
  }, [rawNext]);

  useEffect(() => {
    if (session) {
      router.replace(safeNext);
    }
  }, [session, router, safeNext]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPendingConsent(true);
    setSubmitting(true);
    try {
      const tokens = await discoveryApi.authLogin({
        email: email.trim(),
        password,
        redirectUri: OIDC_REDIRECT_URI,
      });
      const claims = decodeJwtPayload(tokens.id_token || tokens.access_token);
      const sub = String(claims.sub || "");
      if (!sub) {
        throw new Error("Orbit Central Auth token missing subject claim.");
      }
      const userEmail = typeof claims.email === "string" ? claims.email : email.trim().toLowerCase();
      const userName = typeof claims.name === "string" ? claims.name : undefined;
      saveStoredSession({
        accessToken: tokens.access_token,
        idToken: tokens.id_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + (tokens.expires_in || 600) * 1000,
        sub,
        email: userEmail,
        name: userName,
      });
      saveDeviceMemberHint({ email: userEmail, name: userName });
      try {
        window.sessionStorage.removeItem(NEXT_STORAGE_KEY);
        window.sessionStorage.setItem("orbit_discovery_show_welcome", "1");
      } catch {}
      await refreshUser();
      notify(`Signed in to ${PRODUCT_NAME}.`, "success");
      router.replace(safeNext);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Sign-in failed.");
      }
      setSubmitting(false);
    }
  }

  const signupHref = `/signup?next=${encodeURIComponent(safeNext)}${email.trim() ? `&email=${encodeURIComponent(email.trim())}` : ""}${tx ? `&tx=${encodeURIComponent(tx)}` : ""}`;

  return (
    <main className="auth-split">
      <section className="auth-card" style={{ maxWidth: "410px" }}>
        <h1 style={{ fontSize: "26px", margin: "0 0 4px", letterSpacing: "-0.03em" }}>
          Sign in
        </h1>
        <p className="auth-sub" style={{ marginBottom: "18px" }}>
          Continue to {PRODUCT_NAME}
        </p>

        {error && (
          <div className="alert-box" style={{ marginBottom: "14px" }}>
            {error}
          </div>
        )}

        <CentralSsoPanel
          safeNext={safeNext}
          tx={tx}
          mode="login"
          showDividerTop={false}
          onError={setError}
        />

        <div style={{ margin: "16px 0", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ flex: 1, height: "1px", background: "var(--line, rgba(20,20,20,0.14))" }} />
          <span className="eyebrow" style={{ margin: 0, fontSize: "10.5px" }}>OR</span>
          <span style={{ flex: 1, height: "1px", background: "var(--line, rgba(20,20,20,0.14))" }} />
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          <div>
            <label className="eyebrow" htmlFor="l-email" style={{ display: "block", marginBottom: "6px" }}>
              Email
            </label>
            <input
              id="l-email"
              type="email"
              required
              autoComplete="email"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
            />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <label className="eyebrow" htmlFor="l-pass">Password</label>
              <Link
                href={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`}
                style={{ fontSize: "11px", color: "#ff4f38", fontWeight: 600 }}
              >
                Forgot?
              </Link>
            </div>
            <PasswordField
              id="l-pass"
              required
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: "42px", marginTop: "4px" }} disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div style={{ textAlign: "center", fontSize: "12.5px", color: "var(--text-2)", paddingTop: "16px" }}>
          No account?{" "}
          <Link href={signupHref} style={{ color: "var(--text-1)", fontWeight: 700, textDecoration: "underline" }}>
            Sign up
          </Link>
        </div>

        <div style={{ textAlign: "center", fontSize: "11px", color: "var(--text-2)", paddingTop: "10px", opacity: 0.8 }}>
          By continuing, you agree to the{" "}
          <Link href="/terms" style={{ textDecoration: "underline" }}>Terms</Link>,{" "}
          <Link href="/privacy" style={{ textDecoration: "underline" }}>Privacy</Link>, and{" "}
          <a href="https://theorbit.in" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
            theorbit.in
          </a>{" "}
          rules.
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div>
      <MarketingNavbar />
      <Suspense fallback={<div className="auth-split">Loading sign-in...</div>}>
        <LoginContent />
      </Suspense>
    </div>
  );
}
