"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import BusyLabel from "@/components/BusyLabel";
import Guard from "@/components/Guard";
import { PasswordChecklist, PasswordField } from "@/components/PasswordField";
import { PasswordFormSkeleton } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import { passwordProblem } from "@/lib/password";

type Errs = { current?: string; next?: string; confirm?: string; form?: string };

function ChangePasswordForm() {
  const router = useRouter();
  const { changePassword, currentUser } = useStore();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<Errs>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  // Cancel (and "Back" after saving) returns to wherever the user came from.
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push(currentUser?.role === "admin" ? "/admin/library" : "/my-submissions");
  };

  const clear = (k: keyof Errs) => {
    if (errs[k] || errs.form) setErrs((x) => ({ ...x, [k]: undefined, form: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const found: Errs = {};
    if (!current) found.current = "Enter your current password.";
    const problem = next ? passwordProblem(next) : "Enter a new password.";
    if (problem) found.next = problem;
    else if (next === current) found.next = "Your new password must be different from your current one.";
    if (!confirm) found.confirm = "Confirm your new password.";
    else if (confirm !== next) found.confirm = "Passwords do not match.";
    setErrs(found);
    const first = found.current ? "cp-current" : found.next ? "cp-new" : found.confirm ? "cp-confirm" : null;
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setPending(true);
    const res = await changePassword(current, next);
    setPending(false);
    if (!res.ok) {
      const msg = res.error ?? "Something went wrong. Try again.";
      if (/current password/i.test(msg)) {
        setErrs({ current: msg });
        document.getElementById("cp-current")?.focus();
      } else setErrs({ form: msg });
      return;
    }
    setDone(true);
    setCurrent("");
    setNext("");
    setConfirm("");
  };

  if (done) {
    return (
      <div className="pw-state" role="status">
        <span className="pw-state-ico ok" aria-hidden="true">✓</span>
        <h1 className="pw-title">Password changed</h1>
        <p className="lead">Your password has been updated. You&apos;re still signed in. Use the new password next time you log in.</p>
        <div className="pw-actions">
          <button className="btn btn-ink" type="button" onClick={goBack}>Back to where I was</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 className="pw-title">Change password</h1>
      <p className="lead">Confirm your current password, then choose a new one.</p>
      <form className="form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
        {errs.form && <div className="form-error" role="alert">{errs.form}</div>}
        <PasswordField
          id="cp-current"
          label="Current password"
          value={current}
          onChange={(v) => { setCurrent(v); clear("current"); }}
          autoComplete="current-password"
          error={errs.current}
          autoFocus
        />
        <PasswordField
          id="cp-new"
          label="New password"
          value={next}
          onChange={(v) => { setNext(v); clear("next"); }}
          autoComplete="new-password"
          error={errs.next}
          describedBy="cp-rules"
        />
        <PasswordChecklist id="cp-rules" password={next} />
        <PasswordField
          id="cp-confirm"
          label="Confirm new password"
          value={confirm}
          onChange={(v) => { setConfirm(v); clear("confirm"); }}
          autoComplete="new-password"
          error={errs.confirm}
        />
        <div className="form-actions">
          <button className="btn btn-ink" type="submit" disabled={pending} aria-busy={pending}>
            <BusyLabel busy={pending} text="Saving…">Change password</BusyLabel>
          </button>
          <button className="btn btn-ghost" type="button" onClick={goBack} disabled={pending}>
            Cancel
          </button>
        </div>
      </form>
    </>
  );
}

export default function ChangePasswordPage() {
  return (
    <Guard fallback={<PasswordFormSkeleton fields={3} />}>
      <div className="container section pw-page">
        <div className="form-card pw-card">
          <ChangePasswordForm />
        </div>
      </div>
    </Guard>
  );
}
