"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/layout/AuthProvider";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/review", label: "Submission review" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/sources", label: "Discovery sources" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/audit-logs", label: "Audit logs" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, role, loading, login } = useAuth();

  return (
    <AppShell>
      {loading ? (
        <div style={{ padding: "60px 0", color: "var(--text-2)" }}>Checking administrator access...</div>
      ) : !session ? (
        <div className="glass" style={{ maxWidth: "460px", margin: "40px auto", padding: "28px", borderRadius: "16px" }}>
          <span className="eyebrow">ADMINISTRATION</span>
          <h1 style={{ fontSize: "24px", margin: "8px 0 8px" }}>Sign in required</h1>
          <p style={{ color: "var(--text-2)", fontSize: "13px", marginBottom: "18px" }}>
            Sign in with an administrator Orbit account to access moderation and catalog controls.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void login(pathname)}>
            Sign in with Orbit →
          </button>
        </div>
      ) : role !== "admin" ? (
        <div className="glass" style={{ maxWidth: "460px", margin: "40px auto", padding: "28px", borderRadius: "16px" }}>
          <span className="eyebrow">403 · ACCESS DENIED</span>
          <h1 style={{ fontSize: "24px", margin: "8px 0 8px" }}>Administrator role required</h1>
          <p style={{ color: "var(--text-2)", fontSize: "13px", marginBottom: "18px" }}>
            Your Orbit account does not have administrative permissions.
          </p>
          <Link className="btn btn-glass" href="/dashboard">Return to workspace →</Link>
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "20px", paddingBottom: "12px", borderBottom: "1px solid var(--border)" }}>
            {ADMIN_NAV.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`chip ${active ? "is-active" : ""}`}>
                  {item.label}
                </Link>
              );
            })}
          </div>
          {children}
        </div>
      )}
    </AppShell>
  );
}
