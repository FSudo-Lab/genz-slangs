"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import BusyLabel from "@/components/BusyLabel";
import { PasswordChecklist, PasswordField } from "@/components/PasswordField";
import { useStore } from "@/lib/store";
import { passwordProblem } from "@/lib/password";

type View = "checking" | "invalid" | "form" | "done";

/**
 * Read the reset link. Supabase sends users back with "#access_token=…&type=recovery",
 * or "#error=…&error_code=otp_expired" when the link is expired or already used.
 * Local mode sends "?token=…".
 */
function readLink(): { token: string | null; error: string | null } {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const errCode = hash.get("error_code") ?? query.get("error_code");
  const err = hash.get("error") ?? query.get("error");
  if (errCode || err) {
    const expired = errCode === "otp_expired" || /expired|invalid/i.test(hash.get("error_description") ?? "");
    return {
      token: null,
      error: expired
        ? "This reset link has expired or was already used. Request a new one."
        : "This reset link isn't valid. Request a new one.",
    };
  }
  const supabaseToken = hash.get("type") === "recovery" ? hash.get("access_token") : null;
  const token = supabaseToken ?? query.get("token");
  return token ? { token, error: null } : { token: null, error: "This page needs the link from your reset email. Request a new one." };
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const { resetPassword } = useStore();
  const [view, setView] = useState<View>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const token = useRef<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const link = readLink();
    // Keep the token out of the address bar and browser history once read.
    window.history.replaceState(null, "", "/reset-password");
    if (link.token) {
      token.current = link.token;
      setView("form");
    } else {
      setLinkError(link.error);
      setView("invalid");
    }
  }, []);

  // After a successful reset, go to Log in (with a confirmation there too).
  useEffect(() => {
    if (view !== "done") return;
    const t = window.setTimeout(() => router.replace("/login?reset=1"), 3000);
    return () => window.clearTimeout(t);
  }, [view, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending || !token.current) return;
    const next: typeof errs = {};
    const problem = password ? passwordProblem(password) : "Enter a new password.";
    if (problem) next.password = problem;
    if (!confirm) next.confirm = "Confirm your new password.";
    else if (confirm !== password) next.confirm = "Passwords do not match.";
    setErrs(next);
    if (next.password || next.confirm) {
      document.getElementById(next.password ? "rp-new" : "rp-confirm")?.focus();
      return;
    }
    setPending(true);
    const res = await resetPassword(token.current, password);
    setPending(false);
    if (res.ok) {
      setView("done");
      return;
    }
    if (res.linkInvalid) {
      setLinkError(res.error ?? "This reset link is invalid or has expired. Request a new one.");
      setView("invalid");
      return;
    }
    setErrs({ form: res.error ?? "Something went wrong. Try again." });
  };

  return (
    <div className="container section pw-page">
      <div className="form-card pw-card">
        {view === "checking" && (
          <div className="loading" style={{ minHeight: 160 }}>
            <div className="spinner" />
          </div>
        )}

        {view === "invalid" && (
          <div className="pw-state" role="alert">
            <span className="pw-state-ico bad" aria-hidden="true">!</span>
            <h1 className="pw-title">Link not valid</h1>
            <p className="lead">{linkError}</p>
            <div className="pw-actions">
              <Link href="/login?forgot=1" className="btn btn-ink">Request a new link</Link>
              <Link href="/login" className="btn btn-ghost">Back to log in</Link>
            </div>
          </div>
        )}

        {view === "form" && (
          <>
            <h1 className="pw-title">Set a new password</h1>
            <p className="lead">Choose a new password for your Gen Archives account.</p>
            <form className="form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
              {errs.form && <div className="form-error" role="alert">{errs.form}</div>}
              <PasswordField
                id="rp-new"
                label="New password"
                value={password}
                onChange={(v) => { setPassword(v); if (errs.password) setErrs((x) => ({ ...x, password: undefined })); }}
                autoComplete="new-password"
                error={errs.password}
                describedBy="rp-rules"
                autoFocus
              />
              <PasswordChecklist id="rp-rules" password={password} />
              <PasswordField
                id="rp-confirm"
                label="Confirm new password"
                value={confirm}
                onChange={(v) => { setConfirm(v); if (errs.confirm) setErrs((x) => ({ ...x, confirm: undefined })); }}
                autoComplete="new-password"
                error={errs.confirm}
              />
              <div className="form-actions">
                <button className="btn btn-ink" type="submit" disabled={pending} aria-busy={pending}>
                  <BusyLabel busy={pending} text="Saving…">Reset password</BusyLabel>
                </button>
                <Link href="/login" className="btn btn-ghost">Cancel</Link>
              </div>
            </form>
          </>
        )}

        {view === "done" && (
          <div className="pw-state" role="status">
            <span className="pw-state-ico ok" aria-hidden="true">✓</span>
            <h1 className="pw-title">Password reset</h1>
            <p className="lead">Your password has been changed. Taking you to log in…</p>
            <div className="pw-actions">
              <Link href="/login?reset=1" className="btn btn-ink">Log in now</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
