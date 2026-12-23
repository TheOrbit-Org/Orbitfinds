"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { type DayPhase, getDayPhase } from "@/lib/environment";

export type OrbitTheme = "light" | "dark";
export type OrbitThemeMode = "auto" | "light" | "dark";

const THEME_STORAGE_KEY = "orbit_finds_theme";

interface ThemeContextValue {
  theme: OrbitTheme;
  themeMode: OrbitThemeMode;
  dayPhase: DayPhase;
  toggleTheme: () => void;
  setTheme: (next: OrbitTheme) => void;
  setAutoTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolvePhaseAndTheme(mode: OrbitThemeMode, now: Date): { theme: OrbitTheme; phase: DayPhase } {
  const realPhase = getDayPhase(now);
  if (mode === "dark") return { theme: "dark", phase: "night" };
  if (mode === "light") return { theme: "light", phase: realPhase === "night" ? "afternoon" : realPhase };
  return { theme: realPhase === "night" ? "dark" : "light", phase: realPhase };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeMode] = useState<OrbitThemeMode>("auto");
  const [theme, setThemeState] = useState<OrbitTheme>("light");
  const [dayPhase, setDayPhase] = useState<DayPhase>("afternoon");

  const applyResolved = useCallback((mode: OrbitThemeMode) => {
    const { theme: nextTheme, phase } = resolvePhaseAndTheme(mode, new Date());
    setThemeState(nextTheme);
    setDayPhase(phase);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.dayPhase = phase;
  }, []);

  useEffect(() => {
    let initialMode: OrbitThemeMode = "auto";
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light" || saved === "auto") {
        initialMode = saved;
      }
    } catch {}
    setThemeMode(initialMode);
    applyResolved(initialMode);

    const interval = window.setInterval(() => {
      if (initialMode === "auto") {
        applyResolved("auto");
      }
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [applyResolved]);

  useEffect(() => {
    if (themeMode !== "auto") return;
    const interval = window.setInterval(() => applyResolved("auto"), 60_000);
    return () => window.clearInterval(interval);
  }, [themeMode, applyResolved]);

  const setTheme = useCallback(
    (next: OrbitTheme) => {
      setThemeMode(next);
      applyResolved(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {}
    },
    [applyResolved],
  );

  const setAutoTheme = useCallback(() => {
    setThemeMode("auto");
    applyResolved("auto");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, "auto");
    } catch {}
  }, [applyResolved]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, themeMode, dayPhase, toggleTheme, setTheme, setAutoTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}

export function ThemeToggleButton({ compact = false }: { compact?: boolean }) {
  const { theme, themeMode, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle-btn ${compact ? "is-compact" : ""}`}
      aria-label={isDark ? "Switch to light sketch mode" : "Switch to dark lit mode"}
      title={`${isDark ? "Light mode" : "Dark mode"}${themeMode === "auto" ? " (Auto by local time)" : ""}`}
    >
      {isDark ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
      {!compact && <span>{isDark ? "Light" : "Dark"}</span>}
    </button>
  );
}
