"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { centralAuthClient } from "@/lib/orbit-auth";

function VerifyContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";
  const [status, setStatus] = useState<"idle" | "verifying" | "done" | "error">(token ? "verifying" : "idle");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    if (!token) return;
    centralAuthClient
      .verifyEmail(token)
      .then((res) => {
        setMessage(res.message);
        setStatus("done");
      })
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : "Verification failed.");
        setStatus("error");
      });
  }, [token]);

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">ORBIT CENTRAL AUTH · EMAIL VERIFICATION</span>
        <h1>Email verification</h1>
        {status === "verifying" && <p className="auth-sub">Verifying your email token...</p>}
        {status === "done" && <div className="alert-box alert-success" style={{ marginBottom: "16px" }}>{message}</div>}
        {status === "error" && <div className="alert-box" style={{ marginBottom: "16px" }}>{message}</div>}
        {status === "idle" && <p className="auth-sub">Open the verification link from your email inbox to activate your account.</p>}
        <Link className="button button-light" href="/login" style={{ width: "100%" }}>
          Continue to sign in →
        </Link>
      </section>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="auth-shell">Verifying...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
