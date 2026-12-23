"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchGlyph } from "@/components/ui/Icons";
import { useAuth } from "./AuthProvider";
import { SearchOverlay } from "./SearchOverlay";

export function SiteHeader() {
  const pathname = usePathname();
  const { session, role } = useAuth();
  const [overlayOpen, setOverlayOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlayOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="wordmark" href="/" aria-label="Orbit Finds home">
            <span>
              orbit<span className="wordmark-light"> finds</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            <Link className={pathname === "/discover" ? "nav-active" : ""} href="/discover">
              Finds
            </Link>
            <a href="/#categories">Categories</a>
            <Link className={pathname === "/about" ? "nav-active" : ""} href="/about">
              About
            </Link>
            <Link className={pathname === "/submit" ? "nav-active" : ""} href="/submit">
              Submit
            </Link>
            {session && (
              <Link className={pathname.startsWith("/dashboard") ? "nav-active" : ""} href="/dashboard">
                Workspace
              </Link>
            )}
            {session && role === "admin" && (
              <Link className={pathname.startsWith("/admin") ? "nav-active" : ""} href="/admin">
                Admin
              </Link>
            )}
          </nav>

          <div className="header-controls">
            <button
              type="button"
              className="header-cmd"
              onClick={() => setOverlayOpen(true)}
              aria-label="Open quick search"
            >
              <SearchGlyph />
              <span>Quick search</span>
              <kbd>⌘K</kbd>
            </button>
            {session ? (
              <Link className="header-action" href="/dashboard">
                {session.name || session.email || "Dashboard"} <span aria-hidden="true">↗</span>
              </Link>
            ) : (
              <Link className="header-action" href="/login">
                Sign in <span aria-hidden="true">↗</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      <SearchOverlay open={overlayOpen} onClose={() => setOverlayOpen(false)} />
    </>
  );
}
