"use client";

import { useState } from "react";

interface PasswordFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  className?: string;
  showStrength?: boolean;
  mismatch?: boolean;
}

function EyeGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.2 12s3.6-7 9.8-7 9.8 7 9.8 7-3.6 7-9.8 7-9.8-7-9.8-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.7 5.1A10.6 10.6 0 0 1 12 5c6.2 0 9.8 7 9.8 7a18.2 18.2 0 0 1-3.1 4.1" />
      <path d="M6.6 6.6A17.8 17.8 0 0 0 2.2 12s3.6 7 9.8 7a10.2 10.2 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    symbol: boolean;
  };
} {
  const checks = {
    length: password.length >= 10,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: "", color: "transparent", checks };
  }

  let points = 0;
  if (password.length >= 10) points += 1;
  if (password.length >= 14) points += 1;
  if (checks.upper && checks.lower) points += 1;
  if (checks.number) points += 1;
  if (checks.symbol) points += 1;

  if (password.length < 10 || points <= 1) {
    return { score: 1, label: "Weak", color: "#dc2626", checks };
  }
  if (points === 2) {
    return { score: 2, label: "Fair", color: "#d97706", checks };
  }
  if (points === 3 || points === 4) {
    return { score: 3, label: "Good", color: "#2563eb", checks };
  }
  return { score: 4, label: "Strong", color: "#16a34a", checks };
}

export function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  minLength,
  className = "input-field",
  showStrength = false,
  mismatch = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <div>
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <input
          id={id}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          className={className}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            width: "100%",
            paddingRight: "42px",
            ...(mismatch ? { borderColor: "#dc2626" } : undefined),
          }}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          title={visible ? "Hide password" : "Show password"}
          style={{
            position: "absolute",
            right: "8px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "30px",
            height: "30px",
            borderRadius: "8px",
            border: "none",
            background: "transparent",
            color: "var(--text-2, #6b7280)",
            cursor: "pointer",
            padding: 0,
          }}
        >
          {visible ? <EyeOffGlyph /> : <EyeGlyph />}
        </button>
      </div>

      {showStrength && strength && value.length > 0 && (
        <div style={{ marginTop: "8px" }} aria-live="polite">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px" }}>
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                style={{
                  height: "4px",
                  borderRadius: "999px",
                  background:
                    step <= strength.score
                      ? strength.color
                      : "var(--line, rgba(128,128,128,0.22))",
                  transition: "background 150ms ease",
                }}
              />
            ))}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "5px",
              fontSize: "11px",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontWeight: 700, color: strength.color }}>
              Strength: {strength.label}
            </span>
            <span style={{ color: "var(--text-2, #6b7280)", display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ color: strength.checks.length ? "#16a34a" : undefined }}>
                {strength.checks.length ? "✓" : "○"} 10+ chars
              </span>
              <span style={{ color: strength.checks.upper && strength.checks.lower ? "#16a34a" : undefined }}>
                {strength.checks.upper && strength.checks.lower ? "✓" : "○"} A-z
              </span>
              <span style={{ color: strength.checks.number ? "#16a34a" : undefined }}>
                {strength.checks.number ? "✓" : "○"} 0-9
              </span>
              <span style={{ color: strength.checks.symbol ? "#16a34a" : undefined }}>
                {strength.checks.symbol ? "✓" : "○"} Symbol
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
