"use client";

import { useState, type KeyboardEvent } from "react";
import { PASSWORD_RULES, checkPassword } from "@/lib/password";

/** Password input with a show/hide toggle and a Caps Lock note. Used on Reset and Change Password. */
export function PasswordField({
  id, label, value, onChange, autoComplete, error, describedBy, autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  error?: string;
  describedBy?: string;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));
  const errId = `${id}-err`;
  const described = [error ? errId : null, describedBy].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`field pw-field ${error ? "invalid" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="pw-input">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          maxLength={128}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={show}
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {caps && <p className="pw-caps" role="status">Caps Lock is on</p>}
      {error && (
        <p className="pw-error" id={errId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Live checklist of the password rules (matches the API's rules). */
export function PasswordChecklist({ id, password }: { id: string; password: string }) {
  const c = checkPassword(password);
  return (
    <ul className="pw-rules" id={id} aria-label="Password requirements">
      {PASSWORD_RULES.map((r) => {
        const met = r.test(password);
        return (
          <li key={r.label} className={met ? "met" : ""}>
            <span aria-hidden="true">{met ? "✓" : "•"}</span>
            {r.label.charAt(0).toUpperCase() + r.label.slice(1)}
            <span className="sr-only">{met ? " (done)" : " (missing)"}</span>
          </li>
        );
      })}
      {c.tooLong && <li className="bad">72 characters or fewer</li>}
    </ul>
  );
}
