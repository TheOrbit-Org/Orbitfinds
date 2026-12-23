"use client";

import { useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";
import {
  getDeviceMemberHint,
  OIDC_REDIRECT_URI,
  ORBIT_AUTH_ISSUER,
  preparePkceTransaction,
  setPendingConsent,
  startCentralOidcLogin,
} from "@/lib/orbit-auth";

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

interface CentralSsoPanelProps {
  safeNext: string;
  tx?: string;
  mode: "login" | "signup";
  consentAccepted?: boolean;
  requireConsent?: boolean;
  showOrbitSso?: boolean;
  onError: (msg: string | null) => void;
  showDividerTop?: boolean;
}

export function RecognizedMemberBanner({
  safeNext,
  mode,
  onError,
}: {
  safeNext: string;
  mode: "login" | "signup";
  onError: (msg: string | null) => void;
}) {
  const [recognized, setRecognized] = useState<{ label: string; email?: string } | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    const localHint = getDeviceMemberHint();
    if (localHint) {
      setRecognized({
        label: localHint.name || localHint.email || "Orbit Member",
        email: localHint.email,
      });
    }

    discoveryApi
      .authRecognizedMember()
      .then((res) => {
        if (res.recognized) {
          setRecognized((prev) => ({
            label: res.displayName || prev?.label || res.maskedEmail || "Orbit Member",
            email: prev?.email || res.maskedEmail,
          }));
        }
      })
      .catch(() => {});
  }, []);

  if (!recognized) return null;

  async function handleDirectSso() {
    onError(null);
    setStarting(true);
    try {
      await startCentralOidcLogin({ returnTo: safeNext });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not launch direct Orbit SSO.");
      setStarting(false);
    }
  }

  return (
    <div
      style={{
        marginBottom: "16px",
        padding: "13px 14px",
        border: "1.5px solid #161616",
        borderRadius: "8px",
        background: "#fff5f2",
        boxShadow: "2px 2px 0 #161616",
      }}
    >
      <div className="eyebrow" style={{ color: "#ff4f38", marginBottom: "4px" }}>
        WELCOME BACK · ORBIT
      </div>
      <div style={{ fontSize: "13px", color: "#141414", marginBottom: "10px", lineHeight: 1.45 }}>
        Signed in on this device as <strong>{recognized.label}</strong>
        {recognized.email && recognized.label !== recognized.email ? ` (${recognized.email})` : ""} —{" "}
        {mode === "signup"
          ? "you already have an Orbit account. Sign in with one click instead."
          : "sign in with one click using Orbit SSO."}
      </div>
      <button
        type="button"
        className="btn btn-primary"
        style={{ height: "38px", fontSize: "12.5px" }}
        disabled={starting}
        onClick={() => void handleDirectSso()}
      >
        {starting ? "Signing in..." : "Continue with Orbit SSO →"}
      </button>
    </div>
  );
}

export function CentralSsoPanel({
  safeNext,
  tx: existingTx,
  consentAccepted = true,
  requireConsent = false,
  showOrbitSso = false,
  onError,
  showDividerTop = true,
}: CentralSsoPanelProps) {
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  async function handleProviderClick(provider: "google" | "github" | "orbit") {
    onError(null);
    if (requireConsent && !consentAccepted) {
      onError("Please tick the box accepting the theorbit.in Rules, Terms & Privacy Policy first.");
      return;
    }
    setPendingConsent(true);
    setBusyProvider(provider);
    try {
      if (provider === "orbit") {
        await startCentralOidcLogin({ returnTo: safeNext });
        return;
      }

      if (existingTx) {
        const directUrl = `${ORBIT_AUTH_ISSUER}/api/v1/auth/oauth/${provider}/start?tx=${encodeURIComponent(existingTx)}`;
        window.location.assign(directUrl);
        return;
      }

      const pkce = await preparePkceTransaction(safeNext);
      const sso = await discoveryApi.authSsoOptions({
        redirectUri: OIDC_REDIRECT_URI,
        state: pkce.state,
        nonce: pkce.nonce,
        codeChallenge: pkce.codeChallenge,
      });

      const matched = sso.providers.find((p) => p.provider.toLowerCase() === provider);
      if (matched && !matched.enabled) {
        throw new Error(
          `${provider === "google" ? "Google" : "GitHub"} sign-in is not enabled on Orbit Central Auth yet. Please sign in with email & password.`
        );
      }

      if (matched?.start_url) {
        // Resolve relative start_url (or misconfigured localhost issuer) against ORBIT_AUTH_ISSUER
        let resolvedUrl: string;
        try {
          const parsed = new URL(matched.start_url, ORBIT_AUTH_ISSUER);
          const targetIssuer = new URL(ORBIT_AUTH_ISSUER);
          if (parsed.hostname === "localhost" && targetIssuer.hostname !== "localhost") {
            parsed.protocol = targetIssuer.protocol;
            parsed.host = targetIssuer.host;
          }
          resolvedUrl = parsed.toString();
        } catch {
          resolvedUrl = `${ORBIT_AUTH_ISSUER}/api/v1/auth/oauth/${provider}/start?tx=${encodeURIComponent(sso.tx || "")}`;
        }
        window.location.assign(resolvedUrl);
        return;
      }

      if (sso.tx) {
        const fallbackUrl = `${ORBIT_AUTH_ISSUER}/api/v1/auth/oauth/${provider}/start?tx=${encodeURIComponent(sso.tx)}`;
        window.location.assign(fallbackUrl);
        return;
      }

      throw new Error(
        `${provider === "google" ? "Google" : "GitHub"} sign-in could not start right now. Please sign in with email & password.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not connect to Orbit.");
      setBusyProvider(null);
    }
  }

  return (
    <div>
      {showDividerTop && (
        <div style={{ margin: "18px 0 12px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ flex: 1, height: "1px", background: "rgba(20,20,20,0.16)" }} />
          <span className="eyebrow" style={{ margin: 0 }}>OR CONTINUE WITH</span>
          <span style={{ flex: 1, height: "1px", background: "rgba(20,20,20,0.16)" }} />
        </div>
      )}

      <div className="form-stack" style={{ gap: "10px" }}>
        <div className="oauth-grid">
          <button
            type="button"
            className="btn btn-glass"
            style={{ height: "42px", gap: "8px" }}
            disabled={busyProvider !== null}
            onClick={() => void handleProviderClick("google")}
          >
            <GoogleMark />
            <span>{busyProvider === "google" ? "Connecting..." : "Google"}</span>
          </button>

          <button
            type="button"
            className="btn btn-glass"
            style={{ height: "42px", gap: "8px" }}
            disabled={busyProvider !== null}
            onClick={() => void handleProviderClick("github")}
          >
            <GitHubMark />
            <span>{busyProvider === "github" ? "Connecting..." : "GitHub"}</span>
          </button>
        </div>

        {showOrbitSso && (
          <button
            type="button"
            className="btn btn-glass"
            style={{ height: "42px" }}
            disabled={busyProvider !== null}
            onClick={() => void handleProviderClick("orbit")}
          >
            {busyProvider === "orbit" ? "Checking Orbit SSO..." : "Continue with Orbit SSO"}
          </button>
        )}
      </div>
    </div>
  );
}
