"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PasswordField } from "@/components/auth/PasswordField";
import { centralAuthClient } from "@/lib/orbit-auth";

function ResetContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token")?.trim() || "";

  const [mode, setMode] = useState<"token" | "recovery">(tokenFromUrl ? "token" : "token");
  const [token, setToken] = useState(tokenFromUrl);
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res =
        mode === "token"
          ? await centralAuthClient.confirmPasswordReset(token.trim(), newPassword)
          : await centralAuthClient.recoverWithCode(email.trim(), recoveryCode.trim(), newPassword);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">ORBIT CENTRAL AUTH · PASSWORD RESET</span>
        <h1>Reset your password</h1>
        <p className="auth-sub">Confirm your reset token or use a one-time Orbit recovery code.</p>

        <div className="sort-tabs" style={{ marginBottom: "14px" }}>
          <button type="button" className={mode === "token" ? "tab-active" : ""} onClick={() => setMode("token")}>
            Reset Token
          </button>
          <button type="button" className={mode === "recovery" ? "tab-active" : ""} onClick={() => setMode("recovery")}>
            Recovery Code
          </button>
        </div>

        {error && <div className="alert-box" style={{ marginBottom: "14px" }}>{error}</div>}
        {message && <div className="alert-box alert-success" style={{ marginBottom: "14px" }}>{message}</div>}

        <form onSubmit={handleSubmit} className="form-stack">
          {mode === "token" ? (
            <div className="form-field">
              <label htmlFor="rp-tok">Reset Token</label>
              <input id="rp-tok" required className="form-input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste token from email" />
            </div>
          ) : (
            <>
              <div className="form-field">
                <label htmlFor="rp-email">Orbit Email</label>
                <input id="rp-email" type="email" required className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="rp-code">Recovery Code</label>
                <input id="rp-code" required className="form-input" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" />
              </div>
            </>
          )}

          <div className="form-field">
            <label htmlFor="rp-new">New Password (min 10 chars)</label>
            <PasswordField
              id="rp-new"
              required
              minLength={10}
              autoComplete="new-password"
              className="form-input"
              value={newPassword}
              onChange={setNewPassword}
              showStrength
            />
          </div>

          <button type="submit" className="button button-light" disabled={submitting}>
            {submitting ? "Updating..." : "Update password →"}
          </button>

          <div style={{ textAlign: "center", fontSize: "11px" }}>
            <Link href="/login" style={{ color: "var(--orange)" }}>Return to sign in</Link>
          </div>
        </form>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-shell">Loading...</div>}>
      <ResetContent />
    </Suspense>
  );
}
