"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CentralSsoPanel } from "@/components/auth/CentralSsoPanel";
import { PasswordField } from "@/components/auth/PasswordField";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { ApiError, discoveryApi } from "@/lib/api";
import { PRODUCT_NAME, sanitizeNextPath } from "@/lib/config";
import { APP_URL, centralAuthClient, setPendingConsent, startCentralOidcLogin } from "@/lib/orbit-auth";

const NEXT_STORAGE_KEY = "orbit_discovery_auth_next";

function SignupContent() {
  const searchParams = useSearchParams();
  const tx = searchParams.get("tx")?.trim() || "";
  const prefilledEmail = searchParams.get("email")?.trim() || "";
  const rawNext = searchParams.get("next");

  const [safeNext, setSafeNext] = useState("/dashboard");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyExistsEmail, setAlreadyExistsEmail] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAlreadyExistsEmail(null);

    if (!consentAccepted) {
      setError("You must read and agree to the Terms and Conditions and Privacy Policy.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      setPendingConsent(true);
      const res = await discoveryApi.authRegister({
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
        verifyRedirectUri: `${APP_URL}/verify`,
        tx: tx || undefined,
      });
      setMessage(res.message);
      setRegistered(true);
    } catch (err) {
      setPendingConsent(false);
      if (err instanceof ApiError && (err.status === 409 || err.code === "ACCOUNT_EXISTS")) {
        setAlreadyExistsEmail(email.trim().toLowerCase());
      } else {
        setError(err instanceof Error ? err.message : "Registration failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setResending(true);
    try {
      const res = await centralAuthClient.resendVerification(email.trim(), tx || undefined);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend verification.");
    } finally {
      setResending(false);
    }
  }

  const loginHref = `/login?next=${encodeURIComponent(safeNext)}${email.trim() ? `&email=${encodeURIComponent(email.trim())}` : ""}${tx ? `&tx=${encodeURIComponent(tx)}` : ""}`;

  return (
    <main className="auth-split">
      <section className="auth-card" style={{ maxWidth: "410px" }}>
        <h1 style={{ fontSize: "26px", margin: "0 0 4px", letterSpacing: "-0.03em" }}>
          {registered ? "Verify your email" : "Create account"}
        </h1>
        <p className="auth-sub" style={{ marginBottom: "18px" }}>
          {registered
            ? `Check ${email} for your verification link.`
            : `One Orbit account for ${PRODUCT_NAME} and all Orbit apps.`}
        </p>

        {alreadyExistsEmail && (
          <div className="alert-box" style={{ marginBottom: "16px", padding: "14px" }}>
            <strong style={{ display: "block", marginBottom: "4px" }}>
              You already have an Orbit account
            </strong>
            <p style={{ margin: "0 0 10px", fontSize: "12.5px" }}>
              An account for <strong>{alreadyExistsEmail}</strong> is already registered. Please sign in instead—no
              duplicate account was created.
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <Link className="btn btn-primary" style={{ height: "34px", fontSize: "12px", width: "auto" }} href={loginHref}>
                Please login instead →
              </Link>
              <button
                type="button"
                className="btn btn-glass"
                style={{ height: "34px", fontSize: "12px", width: "auto" }}
                onClick={() => void startCentralOidcLogin({ returnTo: safeNext })}
              >
                Login with Orbit SSO
              </button>
            </div>
          </div>
        )}

        {error && <div className="alert-box" style={{ marginBottom: "14px" }}>{error}</div>}
        {message && (
          <div className="badge badge-success" style={{ marginBottom: "14px", padding: "10px 12px", width: "100%", display: "block" }}>
            {message}
          </div>
        )}

        {registered ? (
          <div className="form-stack">
            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-2)", lineHeight: 1.5 }}>
              Already have an account (via <strong>Google</strong>, <strong>GitHub</strong>, or email)? No duplicate
              verification email is sent — just sign in directly.
            </p>
            <button type="button" className="btn btn-glass" disabled={resending} onClick={() => void handleResend()}>
              {resending ? "Sending..." : "Resend verification email"}
            </button>
            <Link className="btn btn-primary" href={loginHref}>
              Proceed to sign in →
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="form-stack">
              <div>
                <label className="eyebrow" htmlFor="r-name" style={{ display: "block", marginBottom: "6px" }}>
                  Display Name
                </label>
                <input
                  id="r-name"
                  className="input-field"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Orbit"
                />
              </div>

              <div>
                <label className="eyebrow" htmlFor="r-email" style={{ display: "block", marginBottom: "6px" }}>
                  Email *
                </label>
                <input
                  id="r-email"
                  type="email"
                  required
                  className="input-field"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setAlreadyExistsEmail(null);
                  }}
                  placeholder="you@domain.com"
                />
              </div>

              <div>
                <label className="eyebrow" htmlFor="r-pass" style={{ display: "block", marginBottom: "6px" }}>
                  Password (min 10 chars) *
                </label>
                <PasswordField
                  id="r-pass"
                  required
                  minLength={10}
                  autoComplete="new-password"
                  value={password}
                  onChange={setPassword}
                  placeholder="At least 10 characters"
                  showStrength
                />
              </div>

              <div>
                <label className="eyebrow" htmlFor="r-conf" style={{ display: "block", marginBottom: "6px" }}>
                  Confirm Password *
                </label>
                <PasswordField
                  id="r-conf"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Repeat password"
                  mismatch={confirmPassword.length > 0 && password !== confirmPassword}
                />
                {confirmPassword.length > 0 && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      marginTop: "6px",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: password === confirmPassword ? "#16a34a" : "#dc2626",
                    }}
                  >
                    {password === confirmPassword ? "✓ Passwords match" : "✕ Passwords do not match"}
                  </div>
                )}
              </div>

              <label className="consent-box">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  required
                />
                <span>
                  I agree to the{" "}
                  <a href="https://theorbit.in" target="_blank" rel="noopener noreferrer">
                    theorbit.in
                  </a>{" "}
                  Rules, <Link href="/terms">Terms</Link>, and <Link href="/privacy">Privacy</Link>.
                </span>
              </label>

              <button type="submit" className="btn btn-primary" style={{ height: "42px" }} disabled={submitting}>
                {submitting ? "Creating account..." : "Create account"}
              </button>
            </form>

            <CentralSsoPanel
              safeNext={safeNext}
              tx={tx}
              mode="signup"
              consentAccepted={consentAccepted}
              requireConsent
              onError={setError}
            />

            <div style={{ textAlign: "center", fontSize: "12.5px", color: "var(--text-2)", paddingTop: "16px" }}>
              Already have an account?{" "}
              <Link href={loginHref} style={{ color: "var(--text-1)", fontWeight: 700, textDecoration: "underline" }}>
                Sign in
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

export default function SignupPage() {
  return (
    <div>
      <MarketingNavbar />
      <Suspense fallback={<div className="auth-split">Loading signup...</div>}>
        <SignupContent />
      </Suspense>
    </div>
  );
}
