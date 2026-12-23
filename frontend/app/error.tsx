"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mkt-container" style={{ padding: "100px 24px", textAlign: "center" }}>
      <span className="badge badge-danger">500 · APPLICATION ERROR</span>
      <h1 style={{ fontSize: "34px", margin: "14px 0 10px" }}>Something went wrong</h1>
      <p style={{ color: "var(--text-2)", marginBottom: "22px" }}>{error.message || "An unexpected error occurred."}</p>
      <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/" className="btn btn-glass">
          Return home
        </Link>
      </div>
    </main>
  );
}
