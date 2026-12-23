"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/layout/AuthProvider";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, loading, login } = useAuth();

  return (
    <AppShell>
      {loading ? (
        <div style={{ padding: "60px 0", color: "var(--text-2)" }}>Loading workspace...</div>
      ) : !session ? (
        <div className="glass" style={{ maxWidth: "460px", margin: "40px auto", padding: "28px", borderRadius: "16px" }}>
          <span className="eyebrow">WORKSPACE ACCESS</span>
          <h1 style={{ fontSize: "24px", margin: "8px 0 8px" }}>Sign in required</h1>
          <p style={{ color: "var(--text-2)", fontSize: "13px", marginBottom: "18px" }}>
            Sign in with Orbit Central Auth to continue to <code>{pathname}</code>.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void login(pathname)}>
            Sign in with Orbit →
          </button>
        </div>
      ) : (
        <main>{children}</main>
      )}
    </AppShell>
  );
}
