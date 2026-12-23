"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";
import {
  centralAuthClient,
  type CentralAccountProfile,
  type CentralSessionItem,
  type ConnectedIdentityResponse,
} from "@/lib/orbit-auth";

export default function SettingsPage() {
  const { session, role, notify } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<CentralAccountProfile | null>(null);
  const [identities, setIdentities] = useState<ConnectedIdentityResponse["providers"]>([]);
  const [sessions, setSessions] = useState<CentralSessionItem[]>([]);

  // Profile & preferences
  const [displayName, setDisplayName] = useState("");
  const [defaultView, setDefaultView] = useState<"grid" | "list">("grid");
  const [emailDigest, setEmailDigest] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Password change / set
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [passErr, setPassErr] = useState<string | null>(null);

  // Recovery codes
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [regenBusy, setRegenBusy] = useState(false);

  // Session revocation
  const [revokingAll, setRevokingAll] = useState(false);

  useEffect(() => {
    if (!session?.accessToken) {
      setLoading(false);
      return;
    }
    let active = true;
    const token = session.accessToken;
    Promise.all([
      centralAuthClient
        .getProfile(token)
        .then((p) => {
          if (!active) return;
          setProfile(p);
          setDisplayName(p.display_name || "");
        })
        .catch(() => {}),
      centralAuthClient
        .listIdentities(token)
        .then((r) => active && setIdentities(r.providers || []))
        .catch(() => {}),
      centralAuthClient
        .listSessions(token)
        .then((r) => active && setSessions(r.sessions || []))
        .catch(() => {}),
      discoveryApi
        .me()
        .then((r) => {
          if (!active) return;
          if (!displayName && r.user?.name) setDisplayName(r.user.name);
          if (r.profile?.preferences) {
            setDefaultView(r.profile.preferences.defaultView);
            setEmailDigest(r.profile.preferences.emailDigest);
          }
        })
        .catch(() => {}),
    ]).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [session?.accessToken]);

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      if (session?.accessToken && displayName.trim()) {
        await centralAuthClient
          .updateProfile(session.accessToken, { display_name: displayName.trim() })
          .then((updated) => setProfile(updated))
          .catch(() => {});
      }
      await discoveryApi.updateSettings({
        displayName: displayName.trim() || undefined,
        preferences: { defaultView, emailDigest },
      });
      notify("Profile & preferences saved.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save settings.", "error");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassErr(null);
    setPassMsg(null);
    if (!session?.accessToken) return;
    if (newPassword.length < 10) {
      setPassErr("New password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr("New passwords do not match.");
      return;
    }
    setSavingPass(true);
    try {
      const res = await centralAuthClient.changePassword(
        session.accessToken,
        currentPassword,
        newPassword
      );
      setPassMsg(res.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("Password updated.", "success");
    } catch (err) {
      setPassErr(
        err instanceof Error
          ? err.message
          : "Could not change password. If you signed up with Google/GitHub, use 'Email me a set-password link' below."
      );
    } finally {
      setSavingPass(false);
    }
  }

  async function handleSendSetPasswordLink() {
    const email = profile?.email || session?.email;
    if (!email) {
      setPassErr("No email address found on your account.");
      return;
    }
    setPassErr(null);
    setPassMsg(null);
    setSendingReset(true);
    try {
      const res = await centralAuthClient.requestPasswordReset(email);
      setPassMsg(res.message || `Password setup/reset link sent to ${email}.`);
      notify("Check your email for the password link.", "success");
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : "Could not send password email.");
    } finally {
      setSendingReset(false);
    }
  }

  async function handleLinkProvider(provider: string) {
    if (!session?.accessToken) return;
    try {
      const res = await centralAuthClient.startLinkIdentity(session.accessToken, provider);
      window.location.assign(res.authorization_url);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Unable to start provider linking.", "error");
    }
  }

  async function handleUnlinkProvider(provider: string, label: string) {
    if (!session?.accessToken) return;
    if (!window.confirm(`Disconnect ${label} from your Orbit account?`)) return;
    try {
      const res = await centralAuthClient.unlinkIdentity(session.accessToken, provider);
      setIdentities(res.providers || []);
      notify(`${label} disconnected.`, "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : `Could not disconnect ${label}.`, "error");
    }
  }

  async function handleRegenerateCodes() {
    if (!session?.accessToken) return;
    if (
      !window.confirm(
        "Regenerate recovery codes? Any previously saved recovery codes will stop working."
      )
    ) {
      return;
    }
    setRegenBusy(true);
    try {
      const res = await centralAuthClient.regenerateRecoveryCodes(session.accessToken);
      setRecoveryCodes(res.codes || []);
      if (profile) {
        setProfile({ ...profile, remaining_recovery_codes: res.codes?.length || 0 });
      }
      notify("New recovery codes generated — save them now!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not regenerate recovery codes.", "error");
    } finally {
      setRegenBusy(false);
    }
  }

  async function handleCopy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied.`, "success");
    } catch {
      notify("Could not copy to clipboard.", "error");
    }
  }

  async function handleRevokeSession(sid: string) {
    if (!session?.accessToken) return;
    try {
      await centralAuthClient.revokeSession(session.accessToken, sid);
      setSessions((prev) => prev.filter((s) => s.id !== sid));
      notify("Session revoked.", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not revoke session.", "error");
    }
  }

  async function handleRevokeAllOthers() {
    if (!session?.accessToken) return;
    if (!window.confirm("Sign out of all other devices and browsers?")) return;
    setRevokingAll(true);
    try {
      await centralAuthClient.revokeOtherSessions(session.accessToken);
      setSessions((prev) => prev.filter((s) => s.current));
      notify("All other sessions revoked.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not revoke other sessions.", "error");
    } finally {
      setRevokingAll(false);
    }
  }

  const userEmail = profile?.email || session?.email || "—";
  const otherActiveCount = sessions.filter((s) => !s.current && s.active).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
      <div className="dash-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="eyebrow">ACCOUNT &amp; SECURITY</span>
          <h1>Account settings</h1>
          <p className="dash-sub">
            Manage your Orbit profile, password, connected logins, recovery codes, and active devices.
          </p>
        </div>
      </div>

      {/* Account Overview */}
      <section className="dash-card" style={{ display: "flex", flexWrap: "wrap", gap: "16px", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "17px" }}>{profile?.display_name || session?.name || "Orbit Member"}</strong>
            <span className={`badge ${profile?.email_verified ? "badge-success" : "badge-warning"}`}>
              {profile?.email_verified ? "Verified" : "Unverified"}
            </span>
            <span className="badge">{role === "admin" ? "Admin" : "Member"}</span>
          </div>
          <span className="dash-sub">{userEmail}</span>
          {profile?.created_at && (
            <span style={{ fontSize: "11.5px", color: "var(--text-3)" }}>
              Member since {new Date(profile.created_at).toLocaleDateString()}
            </span>
          )}
        </div>
        {session?.sub && (
          <button
            type="button"
            className="btn btn-glass"
            style={{ height: "34px", fontSize: "12px" }}
            onClick={() => void handleCopy(session.sub, "Member ID")}
          >
            Copy ID: {session.sub.slice(0, 10)}…
          </button>
        )}
      </section>

      {/* Profile & Discovery Preferences */}
      <form onSubmit={savePreferences} className="dash-card form-stack">
        <div>
          <span className="eyebrow">PROFILE &amp; WORKSPACE</span>
          <h2 style={{ margin: "4px 0 0", fontSize: "18px" }}>Preferences</h2>
        </div>

        <div className="dash-form-row" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div>
            <label className="dash-label" htmlFor="set-name">Display name</label>
            <input
              id="set-name"
              className="input-field"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="set-view">Default directory view</label>
            <select
              id="set-view"
              className="input-field"
              value={defaultView}
              onChange={(e) => setDefaultView(e.target.value as "grid" | "list")}
            >
              <option value="grid">Grid</option>
              <option value="list">List</option>
            </select>
          </div>
        </div>

        <label className="consent-box">
          <input
            type="checkbox"
            checked={emailDigest}
            onChange={(e) => setEmailDigest(e.target.checked)}
          />
          <span>Receive weekly Orbit Finds highlights digest</span>
        </label>

        <div>
          <button type="submit" className="btn btn-primary" disabled={savingPrefs}>
            {savingPrefs ? "Saving..." : "Save preferences"}
          </button>
        </div>
      </form>

      {/* Password & Set Password */}
      <section className="dash-card form-stack">
        <div>
          <span className="eyebrow">SECURITY · PASSWORD</span>
          <h2 style={{ margin: "4px 0 4px", fontSize: "18px" }}>Set or change password</h2>
          <p className="dash-sub">
            Signed up with Google or GitHub and don&rsquo;t have a password yet? Use the email button below to set one.
          </p>
        </div>

        {passErr && <div className="alert-box">{passErr}</div>}
        {passMsg && (
          <div className="badge badge-success" style={{ padding: "10px 12px", width: "100%", display: "block" }}>
            {passMsg}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="form-stack">
          <div>
            <label className="dash-label" htmlFor="set-cur-pass">Current password</label>
            <input
              id="set-cur-pass"
              type="password"
              required
              autoComplete="current-password"
              className="input-field"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
            />
          </div>
          <div className="dash-form-row" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div>
              <label className="dash-label" htmlFor="set-new-pass">New password (min 10 chars)</label>
              <input
                id="set-new-pass"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                className="input-field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 10 characters"
              />
            </div>
            <div>
              <label className="dash-label" htmlFor="set-conf-pass">Confirm new password</label>
              <input
                id="set-conf-pass"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                className="input-field"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <button type="submit" className="btn btn-primary" disabled={savingPass}>
              {savingPass ? "Updating..." : "Update password"}
            </button>
            <button
              type="button"
              className="btn btn-glass"
              disabled={sendingReset}
              onClick={() => void handleSendSetPasswordLink()}
            >
              {sendingReset ? "Sending..." : "Email me a set / reset password link"}
            </button>
          </div>
        </form>
      </section>

      {/* Connected Identities */}
      <section className="dash-card">
        <span className="eyebrow">CONNECTED LOGINS</span>
        <h2 style={{ margin: "4px 0 12px", fontSize: "18px" }}>External providers</h2>
        {loading ? (
          <div className="dash-skeleton" style={{ height: "72px" }} />
        ) : identities.length === 0 ? (
          <p className="dash-sub">Connected provider details appear here once loaded from Orbit.</p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {identities.map((id) => (
              <div
                key={id.provider}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "12px 14px",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <strong>{id.label}</strong>
                    {id.linked && <span className="badge badge-success">Connected</span>}
                  </div>
                  <div className="dash-sub" style={{ fontSize: "12px", marginTop: "2px" }}>
                    {id.linked
                      ? `${id.external_email || "Linked"}${id.linked_at ? ` · since ${new Date(id.linked_at).toLocaleDateString()}` : ""}`
                      : id.configured
                        ? "Not connected"
                        : "Unavailable right now"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  {id.configured && !id.linked && (
                    <button
                      type="button"
                      className="btn btn-glass"
                      style={{ height: "34px", fontSize: "12px" }}
                      onClick={() => void handleLinkProvider(id.provider)}
                    >
                      Connect {id.label}
                    </button>
                  )}
                  {id.linked && (
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => void handleUnlinkProvider(id.provider, id.label)}
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recovery Codes */}
      <section className="dash-card form-stack">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <span className="eyebrow">ACCOUNT RECOVERY</span>
            <h2 style={{ margin: "4px 0 4px", fontSize: "18px" }}>Recovery codes</h2>
            <p className="dash-sub">
              {profile
                ? `${profile.remaining_recovery_codes} unused recovery code${profile.remaining_recovery_codes === 1 ? "" : "s"} remaining.`
                : "One-time backup codes to regain access if you lose your password."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-glass"
            disabled={regenBusy}
            onClick={() => void handleRegenerateCodes()}
          >
            {regenBusy ? "Generating..." : "Regenerate codes"}
          </button>
        </div>

        {recoveryCodes && recoveryCodes.length > 0 && (
          <div style={{ display: "grid", gap: "10px" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                gap: "8px",
                padding: "14px",
                borderRadius: "10px",
                border: "1px dashed #ff4f38",
                fontFamily: "monospace",
                fontSize: "13px",
              }}
            >
              {recoveryCodes.map((code) => (
                <span key={code}>{code}</span>
              ))}
            </div>
            <div>
              <button
                type="button"
                className="btn btn-glass"
                style={{ height: "34px", fontSize: "12px" }}
                onClick={() => void handleCopy(recoveryCodes.join("\n"), "Recovery codes")}
              >
                Copy all codes
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Sessions */}
      <section className="dash-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <div>
            <span className="eyebrow">DEVICES &amp; SESSIONS</span>
            <h2 style={{ margin: "4px 0 0", fontSize: "18px" }}>
              Active sessions{" "}
              <span className="badge" style={{ verticalAlign: "middle", marginLeft: "6px" }}>
                {sessions.length}
              </span>
            </h2>
          </div>
          {otherActiveCount > 0 && (
            <button
              type="button"
              className="btn-danger"
              disabled={revokingAll}
              onClick={() => void handleRevokeAllOthers()}
            >
              {revokingAll ? "Revoking..." : `Sign out ${otherActiveCount} other`}
            </button>
          )}
        </div>

        {loading ? (
          <div className="dash-skeleton" style={{ height: "72px" }} />
        ) : sessions.length === 0 ? (
          <p className="dash-sub">No active sessions returned from Orbit.</p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {sessions.map((s) => (
              <div
                key={s.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "12px 14px",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <strong>{s.device_label || "Browser session"}</strong>
                    {s.current && <span className="badge badge-success">Current</span>}
                  </div>
                  <div className="dash-sub" style={{ fontSize: "12px", marginTop: "2px" }}>
                    IP {s.ip_masked} · Last seen {new Date(s.last_seen_at).toLocaleString()}
                  </div>
                </div>
                {!s.current && s.active && (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => void handleRevokeSession(s.id)}
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
