"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { ThemeToggleButton } from "@/components/layout/ThemeProvider";
import { CloseGlyph, GitHubGlyph, MenuGlyph } from "@/components/ui/Icons";
import { PRODUCT_NAME } from "@/lib/config";

function SketchUnderline() {
  return (
    <svg className="ft-underline" viewBox="0 0 88 9" aria-hidden="true">
      <path d="M2 6.5c24-4 54-3 84-1.5" />
    </svg>
  );
}

export function MarketingNavbar() {
  const pathname = usePathname();
  const { session } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const leftItems = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Finds" },
    { href: "/submit", label: "Submit" },
  ];

  const rightItems = [
    { href: "/verification", label: "Verification" },
    { href: "/about", label: "About" },
    session
      ? { href: "/dashboard", label: "Dashboard" }
      : { href: "/login", label: "Sign in" },
  ];

  const allItems = [...leftItems, ...rightItems];

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href ||
        (href === "/discover" && pathname.startsWith("/project/")) ||
        (href === "/dashboard" && pathname.startsWith("/dashboard"));

  return (
    <header className="ft-header-wrap">
      <div className="ft-header-bar">
        <nav className="ft-nav-group ft-nav-left" aria-label="Primary navigation left">
          {leftItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} className={`ft-nav-link ${active ? "is-active" : ""}`}>
                <span>{item.label}</span>
                {active && <SketchUnderline />}
              </Link>
            );
          })}
        </nav>

        <Link href="/" className="ft-brand-plaque" aria-label={PRODUCT_NAME}>
          <svg className="ft-marker-bg" viewBox="0 0 184 84" preserveAspectRatio="none" aria-hidden="true">
            {/* Hand-drawn sketchy tag outline */}
            <path
              d="M11 2 L10 66 Q11 73 20 74 L162 72 Q173 71 174 63 L172 2"
              fill="none"
              stroke="#161616"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Black marker zig-zag strokes shaded with natural paper gaps */}
            <path
              d="M18 11 L163 7 M14 21 L169 16 M19 31 L162 25 M13 41 L170 35 M18 50 L163 45 M16 60 L168 55 M24 68 L156 64"
              fill="none"
              stroke="#161616"
              strokeWidth="9.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Extra loose marker overlap strokes + coral accent edge */}
            <path
              d="M28 16 L154 22 M22 36 L158 42 M26 56 L152 60"
              fill="none"
              stroke="#161616"
              strokeWidth="7"
              strokeLinecap="round"
            />
            {/* Feathered coral marker underline */}
            <path
              d="M20 77 Q92 81 164 75"
              fill="none"
              stroke="#ff4f38"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
          <span className="ft-plaque-script">Finds</span>
          <span className="ft-plaque-sub">
            <i className="ft-plaque-dot" aria-hidden="true" />
            ORBIT
          </span>
        </Link>

        <nav className="ft-nav-group ft-nav-right" aria-label="Primary navigation right">
          {rightItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} className={`ft-nav-link ${active ? "is-active" : ""}`}>
                <span>{item.label}</span>
                {active && <SketchUnderline />}
              </Link>
            );
          })}
          <a
            href="https://github.com/TheOrbit-Org/Orbitfinds"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Orbit Finds on GitHub"
            title="Orbit Finds on GitHub"
            className="ft-github-link"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "34px",
              height: "34px",
              borderRadius: "999px",
              border: "1.5px solid currentColor",
              color: "var(--text-1)",
              opacity: 0.9,
            }}
          >
            <GitHubGlyph className="w-4 h-4" />
          </a>
          <ThemeToggleButton compact />
        </nav>

        <div className="ft-mobile-controls">
          <a
            href="https://github.com/TheOrbit-Org/Orbitfinds"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Orbit Finds on GitHub"
            title="Orbit Finds on GitHub"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "32px",
              height: "32px",
              borderRadius: "999px",
              border: "1.5px solid currentColor",
              color: "var(--text-1)",
            }}
          >
            <GitHubGlyph className="w-4 h-4" />
          </a>
          <ThemeToggleButton compact />
          <button
            type="button"
            className="ft-mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <CloseGlyph className="w-4 h-4" /> : <MenuGlyph className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="ft-mobile-drawer">
          {allItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`ft-mobile-link ${isActive(item.href) ? "is-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
