"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BellGlyph,
  BookmarkGlyph,
  CloseGlyph,
  CompassGlyph,
  DiagramGlyph,
  IdeaGlyph,
  LayersGlyph,
  LogoutGlyph,
  MenuGlyph,
  SearchGlyph,
  SettingsGlyph,
  ShieldCheckGlyph,
  SidebarGlyph,
  UploadGlyph,
} from "@/components/ui/Icons";
import { discoveryApi } from "@/lib/api";
import { PRODUCT_NAME } from "@/lib/config";
import { PILL_SPRING } from "@/lib/motion";
import type { SubmissionItem } from "@/types/discovery";
import { useAuth } from "./AuthProvider";
import { ThemeToggleButton } from "./ThemeProvider";
import { SearchOverlay } from "./SearchOverlay";

const SIDEBAR_COLLAPSED_KEY = "orbit_discovery_sidebar_collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, role, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
    } catch {}
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setBellOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!session) {
      setSubmissions([]);
      return;
    }
    discoveryApi
      .listMySubmissions()
      .then((res) => setSubmissions(res.items.slice(0, 5)))
      .catch(() => {});
  }, [session]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlayOpen((prev) => !prev);
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setOverlayOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {}
      return next;
    });
  }

  const submitHref = session ? "/dashboard/submit" : "/login?next=%2Fdashboard%2Fsubmit";

  const navItems = [
    { href: "/discover", label: "Finds", icon: CompassGlyph, match: (p: string) => p === "/discover" || p.startsWith("/project/") },
    { href: session ? "/dashboard/saved" : "/login?next=%2Fdashboard%2Fsaved", label: "Saved", icon: BookmarkGlyph, match: (p: string) => p === "/dashboard/saved" },
    { href: session ? "/dashboard/collections" : "/login?next=%2Fdashboard%2Fcollections", label: "Collections", icon: LayersGlyph, match: (p: string) => p.startsWith("/dashboard/collections") },
    { href: session ? "/dashboard/ideas" : "/login?next=%2Fdashboard%2Fideas", label: "Ideas", icon: IdeaGlyph, match: (p: string) => p === "/dashboard/ideas" },
    { href: session ? "/dashboard/diagrams" : "/login?next=%2Fdashboard%2Fdiagrams", label: "Diagrams", icon: DiagramGlyph, match: (p: string) => p.startsWith("/dashboard/diagrams") },
    { href: submitHref, label: "Submit project", icon: UploadGlyph, accent: true, match: (p: string) => p === "/dashboard/submit" },
    { href: session ? "/dashboard/submissions" : "/login?next=%2Fdashboard%2Fsubmissions", label: "My submissions", icon: ShieldCheckGlyph, match: (p: string) => p.startsWith("/dashboard/submissions") },
    { href: session ? "/dashboard/settings" : "/login?next=%2Fdashboard%2Fsettings", label: "Settings", icon: SettingsGlyph, match: (p: string) => p === "/dashboard/settings" },
  ];

  return (
    <div className={`app-frame ${collapsed ? "is-collapsed" : ""}`}>
      <aside className={`app-sidebar ${mobileMenuOpen ? "is-mobile-open" : ""}`}>
        <div className="sidebar-top">
          <Link className="wordmark" href="/">
            <span>{collapsed ? "OF" : PRODUCT_NAME}</span>
          </Link>
          {mobileMenuOpen ? (
            <button type="button" className="sidebar-collapse-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close sidebar">
              <CloseGlyph className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" className="sidebar-collapse-btn" onClick={toggleCollapse} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              <SidebarGlyph className="w-4 h-4" />
            </button>
          )}
        </div>

        <button type="button" className="sidebar-search-btn glass" onClick={() => setOverlayOpen(true)}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <SearchGlyph className="w-3.5 h-3.5" />
            {!collapsed && "Search"}
          </span>
          {!collapsed && <kbd>/</kbd>}
        </button>

        <nav className="app-nav" aria-label="Workspace sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`app-nav-link ${active ? "is-active" : ""} ${item.accent ? "is-accent" : ""}`}
              >
                {active && <m.span layoutId="sidebar-pill" className="sidebar-pill" transition={PILL_SPRING} />}
                <Icon />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          {session && role === "admin" && (
            <Link
              href="/admin"
              title={collapsed ? "Admin" : undefined}
              className={`app-nav-link ${pathname.startsWith("/admin") ? "is-active" : ""}`}
            >
              {pathname.startsWith("/admin") && <m.span layoutId="sidebar-pill" className="sidebar-pill" transition={PILL_SPRING} />}
              <ShieldCheckGlyph />
              {!collapsed && <span>Admin</span>}
            </Link>
          )}
        </nav>

        <div className="sidebar-bottom">
          {session ? (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 6px" }}>
                {!collapsed && (
                  <div style={{ overflow: "hidden" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 600, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>
                      {session.name || session.email || "Orbit User"}
                    </div>
                    <span className="badge" style={{ marginTop: "3px", fontSize: "10px" }}>Free plan</span>
                  </div>
                )}
                <button type="button" className="sidebar-collapse-btn" onClick={() => void logout()} title="Sign out" aria-label="Sign out">
                  <LogoutGlyph className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            !collapsed && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <Link href="/login" className="btn btn-primary" style={{ height: "34px", fontSize: "12px" }}>
                  Login
                </Link>
                <Link href="/signup" className="btn btn-glass" style={{ height: "34px", fontSize: "12px" }}>
                  Sign up
                </Link>
              </div>
            )
          )}
        </div>
      </aside>

      <div className="app-canvas">
        <div className="mobile-topbar">
          <Link className="wordmark" href="/">
            <span>{PRODUCT_NAME}</span>
          </Link>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <ThemeToggleButton compact />
            <button type="button" className="btn btn-glass" style={{ height: "32px", padding: "0 10px" }} onClick={() => setOverlayOpen(true)}>
              <SearchGlyph className="w-3.5 h-3.5" />
            </button>
            <button type="button" className="btn btn-glass" style={{ height: "32px", padding: "0 10px" }} onClick={() => setMobileMenuOpen(true)}>
              <MenuGlyph className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 32px 0",
            position: "relative",
          }}
        >
          <Link href="/discover" className="btn btn-ghost" style={{ height: "30px", padding: "0 10px", fontSize: "12px" }}>
            ← All Finds
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", position: "relative" }}>
            <ThemeToggleButton />
            <Link href="/dashboard/submit" className="btn btn-primary" style={{ height: "30px", padding: "0 12px", fontSize: "12px" }}>
              Submit project
            </Link>
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={() => setBellOpen((v) => !v)}
              aria-label="Submission notifications"
            >
              <BellGlyph className="w-4 h-4" />
            </button>
            {bellOpen && (
              <div className="glass-strong" style={{ position: "absolute", top: "38px", right: 0, width: "280px", borderRadius: "12px", padding: "12px", zIndex: 50 }}>
                <div className="eyebrow" style={{ marginBottom: "8px" }}>Submission Updates</div>
                {submissions.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--text-2)" }}>
                    {session ? "No submission updates yet." : "Sign in to receive submission review updates."}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {submissions.map((s) => (
                      <Link key={s._id} href={`/dashboard/submissions/${s._id}`} style={{ fontSize: "12px", padding: "6px", borderRadius: "8px", background: "rgba(20,20,20,0.04)" }}>
                        <strong>{s.projectName}</strong> · <span style={{ color: "var(--accent-from)" }}>{s.status.replace(/_/g, " ")}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="canvas-inner" style={{ paddingTop: "18px" }}>{children}</div>
      </div>

      <SearchOverlay open={overlayOpen} onClose={() => setOverlayOpen(false)} />
    </div>
  );
}
