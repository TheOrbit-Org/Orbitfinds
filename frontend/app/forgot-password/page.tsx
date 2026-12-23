"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { centralAuthClient } from "@/lib/orbit-auth";

function ForgotContent() {
  const searchParams = useSearchParams();
  const tx = searchParams.get("tx")?.trim() || "";
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await centralAuthClient.requestPasswordReset(email.trim(), tx || undefined);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">ORBIT CENTRAL AUTH · RECOVERY</span>
        <h1>Forgot password</h1>
        <p className="auth-sub">Enter your Orbit email to receive a password reset link.</p>

        {error && <div className="alert-box" style={{ marginBottom: "14px" }}>{error}</div>}
        {message && <div className="alert-box alert-success" style={{ marginBottom: "14px" }}>{message}</div>}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-field">
            <label htmlFor="f-email">Orbit Email</label>
            <input id="f-email" type="email" required className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" />
          </div>
          <button type="submit" className="button button-light" disabled={submitting}>
            {submitting ? "Sending..." : "Send reset instructions →"}
          </button>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#9697a0" }}>
            <Link href="/login">Back to sign in</Link>
            <Link href="/reset-password" style={{ color: "var(--lilac)" }}>Use recovery code</Link>
          </div>
        </form>
      </section>
    </main>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-shell">Loading...</div>}>
      <ForgotContent />
    </Suspense>
  );
}
