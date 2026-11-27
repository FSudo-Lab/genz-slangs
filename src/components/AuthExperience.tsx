"use client";

import Logo from "@/components/Logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { useStore } from "@/lib/store";
import "@/app/auth.css";

type Mode = "login" | "signup";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ---------- the word field ---------- */
const WORDS = [
  "rizz", "no cap", "bet", "slay", "delulu", "sus", "bussin", "mid", "cooked", "aura",
  "ate", "lowkey", "ick", "goated", "glow up", "brainrot", "NPC", "locked in", "charot", "lodi",
  "petmalu", "sana all", "werpa", "hugot", "based", "yeet", "sigma", "rent free", "touch grass", "it's giving",
];

interface WordDef {
  text: string;
  x: number;
  y: number;
  size: number;
  depth: number;
  rot: number;
  dur: number;
  delay: number;
  enter: number;
  bx: number;
  by: number;
}

function buildWords(): WordDef[] {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const cols = 6;
  const rows = 5;
  return WORDS.map((text, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = ((c + 0.5 + (rnd() - 0.5) * 0.7) / cols) * 100;
    const y = ((r + 0.5 + (rnd() - 0.5) * 0.7) / rows) * 100;
    const depth = 0.35 + rnd() * 0.65;
    const dx = x - 50;
    const dy = y - 50;
    const len = Math.hypot(dx, dy) || 1;
    return {
      text, x, y,
      size: 34 + depth * 64,
      depth,
      rot: (rnd() - 0.5) * 14,
      dur: 5 + rnd() * 5,
      delay: -rnd() * 6,
      enter: 0.25 + rnd() * 0.9,
      bx: (dx / len) * (500 + rnd() * 500),
      by: (dy / len) * (400 + rnd() * 400),
    };
  });
}

/* ---------- kinetic heading ---------- */
function Kinetic({ text, play }: { text: string; play: boolean }) {
  let i = 0;
  return (
    <h1 className={`k ${play ? "play" : ""}`} aria-label={text}>
      {text.split(" ").map((w, wi) => (
        <span key={wi} className="wd" aria-hidden="true">
          {w.split("").map((ch) => (
            <span key={i} className="ch" style={{ ["--i" as string]: i++ } as CSSProperties}>
              {ch}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}

function nextPath(): string {
  if (typeof window === "undefined") return "/archive";
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") && !n.startsWith("/signup") ? n : "/archive";
}

<<<<<<< HEAD
/* ---------- validation ---------- */
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const USERNAME_RE = /^[A-Za-z0-9._]+$/;
const AUTH_LATENCY = 750;

const PASSWORD_RULES = [
  { label: "8 or more characters", test: (p: string) => p.length >= 8 },
  { label: "a lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "an uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "a number", test: (p: string) => /\d/.test(p) },
  { label: "a symbol (like ! @ # $)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

function checkPassword(pw: string) {
  const missing = PASSWORD_RULES.filter((r) => !r.test(pw)).map((r) => r.label);
  const met = PASSWORD_RULES.length - missing.length;
  const level = !pw ? 0 : met <= 2 ? 1 : met <= 4 ? 2 : 3;
  return { missing, level, ok: missing.length === 0 };
}

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const STRENGTH_LABEL = ["", "Weak", "Medium", "Strong"];

/* ---------- password input ---------- */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 20 20 4" />}
    </svg>
  );
}

function PasswordInput({
  id, value, onChange, autoComplete, placeholder = "Your password", invalid, describedBy,
}: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string; invalid?: boolean; describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const hasText = value.length > 0;
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));
  return (
    <>
      <div className={`a-input ${hasText ? "has-text" : ""}`}>
        <input
          id={id}
          type={show && hasText ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => { onChange(e.target.value); if (!e.target.value) setShow(false); }}
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="toggle"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          tabIndex={hasText ? 0 : -1}
          aria-hidden={!hasText}
        >
          <EyeIcon off={show} />
        </button>
      </div>
      {caps && <p className="caps-note" role="status">Caps Lock is on</p>}
    </>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p className="field-error" id={id} role="alert">{message}</p> : null;
}

/* ---------- magnetic submit button ---------- */
=======
/* ---------- validation (client side; the API must enforce the same rules later) ---------- */
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const USERNAME_RE = /^[A-Za-z0-9._]+$/;
/** Simulated network time. Replace the timeout with the real API call once the backend exists. */
const AUTH_LATENCY = 750;

const PASSWORD_RULES = [
  { label: "8 or more characters", test: (p: string) => p.length >= 8 },
  { label: "a lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "an uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "a number", test: (p: string) => /\d/.test(p) },
  { label: "a symbol (like ! @ # $)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

/** level: 0 empty, 1 weak, 2 medium, 3 strong. A password is accepted only when every rule passes. */
function checkPassword(pw: string) {
  const missing = PASSWORD_RULES.filter((r) => !r.test(pw)).map((r) => r.label);
  const met = PASSWORD_RULES.length - missing.length;
  const level = !pw ? 0 : met <= 2 ? 1 : met <= 4 ? 2 : 3;
  return { missing, level, ok: missing.length === 0 };
}

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const STRENGTH_LABEL = ["", "Weak", "Medium", "Strong"];

/* ---------- password input: the eye only appears once something is typed ---------- */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 20 20 4" />}
    </svg>
  );
}

function PasswordInput({
  id, value, onChange, autoComplete, placeholder = "Your password", invalid, describedBy,
}: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string; invalid?: boolean; describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const hasText = value.length > 0;
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));
  return (
    <>
      <div className={`a-input ${hasText ? "has-text" : ""}`}>
        <input
          id={id}
          type={show && hasText ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (!e.target.value) setShow(false);
          }}
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="toggle"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          tabIndex={hasText ? 0 : -1}
          aria-hidden={!hasText}
        >
          <EyeIcon off={show} />
        </button>
      </div>
      {caps && (
        <p className="caps-note" role="status">
          Caps Lock is on
        </p>
      )}
    </>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  ) : null;
}

/* ---------- magnetic submit button (with a loading state) ---------- */
>>>>>>> development
function MagneticButton({ children, disabled, loading, loadingText }: { children: React.ReactNode; disabled?: boolean; loading?: boolean; loadingText?: string }) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const raf = useRef(0);
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${((clientX - (r.left + r.width / 2)) / r.width) * 14}px`);
      el.style.setProperty("--my", `${((clientY - (r.top + r.height / 2)) / r.height) * 10}px`);
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    ref.current?.style.setProperty("--mx", "0px");
    ref.current?.style.setProperty("--my", "0px");
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button ref={ref} className={`a-submit ${loading ? "loading" : ""}`} type="submit" disabled={disabled || loading} aria-busy={loading || undefined} onPointerMove={move} onPointerLeave={leave}>
<<<<<<< HEAD
      {loading ? (<><span className="spin" aria-hidden="true" />{loadingText}</>) : children}
=======
      {loading ? (
        <>
          <span className="spin" aria-hidden="true" />
          {loadingText}
        </>
      ) : (
        children
      )}
>>>>>>> development
    </button>
  );
}

/* ---------- faces ---------- */
interface FaceProps {
  active: boolean;
  played: boolean;
  onDone: (name: string, kind: Mode) => void;
  onSwitch: (m: Mode) => void;
  busy: boolean;
}

<<<<<<< HEAD
interface TermsProps {
  agreed: boolean;
  setAgreed: (v: boolean) => void;
  openTerms: (trigger: HTMLElement | null) => void;
}

=======
>>>>>>> development
type LoginView = "login" | "forgot" | "sent";

function LoginFace({ active, played, onDone, onSwitch, busy }: FaceProps) {
  const { login, users } = useStore();
  const [view, setView] = useState<LoginView>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [pending, setPending] = useState(false);
  const timer = useRef(0);
  const locked = busy || pending;

  useEffect(() => () => window.clearTimeout(timer.current), []);
<<<<<<< HEAD
  useEffect(() => {
    if (!active) { setView("login"); setFieldErr({}); setError(null); }
=======
  // Leaving this face resets it to the plain log in form.
  useEffect(() => {
    if (!active) {
      setView("login");
      setFieldErr({});
      setError(null);
    }
>>>>>>> development
  }, [active]);

  const later = (fn: () => void) => {
    setPending(true);
    timer.current = window.setTimeout(fn, AUTH_LATENCY);
  };
  const checkEmail = (id: string): boolean => {
    const m = email.trim();
    const msg = !m ? "Enter your email address." : !EMAIL_RE.test(m) ? "Enter a valid email address." : undefined;
    setFieldErr((f) => ({ ...f, email: msg }));
    if (msg) document.getElementById(id)?.focus();
    return !msg;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const errs: { email?: string; password?: string } = {};
    if (!email.trim()) errs.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email.trim())) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Enter your password.";
    setFieldErr(errs);
    if (errs.email || errs.password) {
      setError(null);
      document.getElementById(errs.email ? "l-email" : "l-password")?.focus();
      return;
    }
<<<<<<< HEAD
    setError(null);
    later(() => {
      const res = login(email, password);
      setPending(false);
      if (!res.ok) {
        setError("Incorrect email or password.");
        setErrKey((k) => k + 1);
        return;
      }
      const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      onDone(u?.username ?? "friend", "login");
    });
=======
    setError(null);
    later(() => {
      const res = login(email, password);
      setPending(false);
      if (!res.ok) {
        setError("Incorrect email or password.");
        setErrKey((k) => k + 1);
        return;
      }
      const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      onDone(u?.username ?? "friend", "login");
    });
  };

  const submitForgot = (e: FormEvent) => {
    e.preventDefault();
    if (locked || !checkEmail("l-forgot-email")) return;
    later(() => {
      setPending(false);
      setView("sent");
    });
  };

  const fill = (mail: string) => {
    setEmail(mail);
    setPassword("demo1234");
    setError(null);
    setFieldErr({});
  };
  const back = () => {
    setView("login");
    setFieldErr({});
    setError(null);
>>>>>>> development
  };

  const submitForgot = (e: FormEvent) => {
    e.preventDefault();
    if (locked || !checkEmail("l-forgot-email")) return;
    later(() => { setPending(false); setView("sent"); });
  };

  const fill = (mail: string) => { setEmail(mail); setPassword("demo1234"); setError(null); setFieldErr({}); };
  const back = () => { setView("login"); setFieldErr({}); setError(null); };

  return (
    <div className="face face-front" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />

      {view === "login" && (
        <>
          <Kinetic text="Welcome back." play={active || played} />
          <p className="sub in-up" style={{ ["--i" as string]: 0 } as CSSProperties}>Log in to submit slang and see where your words stand.</p>
          <form className="a-form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
            <fieldset className="a-set" disabled={locked}>
<<<<<<< HEAD
              {error && <div className="a-error" key={errKey} role="alert">{error}</div>}
=======
              {error && (
                <div className="a-error" key={errKey} role="alert">
                  {error}
                </div>
              )}
>>>>>>> development
              <div className={`a-field in-up ${fieldErr.email ? "invalid" : ""}`} style={{ ["--i" as string]: 1 } as CSSProperties}>
                <label htmlFor="l-email">Email</label>
                <div className="a-input">
                  <input
<<<<<<< HEAD
                    id="l-email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (fieldErr.email) setFieldErr((f) => ({ ...f, email: undefined })); }}
=======
                    id="l-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErr.email) setFieldErr((f) => ({ ...f, email: undefined }));
                    }}
>>>>>>> development
                    placeholder="you@email.com"
                    aria-invalid={fieldErr.email ? true : undefined}
                    aria-describedby={fieldErr.email ? "l-email-err" : undefined}
                  />
                </div>
                <FieldError id="l-email-err" message={fieldErr.email} />
              </div>
              <div className={`a-field in-up ${fieldErr.password ? "invalid" : ""}`} style={{ ["--i" as string]: 2 } as CSSProperties}>
<<<<<<< HEAD
                <label htmlFor="l-password">Password</label>
                <PasswordInput
                  id="l-password"
                  value={password}
                  onChange={(v) => { setPassword(v); if (fieldErr.password) setFieldErr((f) => ({ ...f, password: undefined })); }}
=======
                <div className="a-label-row">
                  <label htmlFor="l-password">Password</label>
                  <button type="button" className="a-link" onClick={() => { setView("forgot"); setFieldErr({}); setError(null); }}>
                    Forgot password?
                  </button>
                </div>
                <PasswordInput
                  id="l-password"
                  value={password}
                  onChange={(v) => {
                    setPassword(v);
                    if (fieldErr.password) setFieldErr((f) => ({ ...f, password: undefined }));
                  }}
>>>>>>> development
                  autoComplete="current-password"
                  invalid={!!fieldErr.password}
                  describedBy={fieldErr.password ? "l-password-err" : undefined}
                />
                <FieldError id="l-password-err" message={fieldErr.password} />
              </div>
              <div className="in-up" style={{ ["--i" as string]: 3 } as CSSProperties}>
                <MagneticButton disabled={busy} loading={pending} loadingText="Logging in…">Log in</MagneticButton>
              </div>
            </fieldset>
          </form>
<<<<<<< HEAD
          <div className="a-foot in-up" style={{ ["--i" as string]: 4 } as CSSProperties}>
            <button type="button" className="a-link" onClick={() => { setView("forgot"); setFieldErr({}); setError(null); }} disabled={locked}>
              Forgot password?
            </button>
            <span className="a-note">
              New here? <button type="button" onClick={() => onSwitch("signup")} disabled={locked}>Sign up</button>
            </span>
          </div>
          <div className="a-demo in-up" style={{ ["--i" as string]: 5 } as CSSProperties}>
            Trying the demo? Password is demo1234.
            <div className="a-demo-row">
              <button type="button" className="a-chip" onClick={() => fill("kyla@genzarchives.test")} disabled={locked}>Fill as user</button>
              <button type="button" className="a-chip" onClick={() => fill("admin@genzarchives.test")} disabled={locked}>Fill as admin</button>
            </div>
          </div>
=======
          <div className="a-demo in-up" style={{ ["--i" as string]: 4 } as CSSProperties}>
            Trying the demo? Password is demo1234.
            <div className="a-demo-row">
              <button type="button" className="a-chip" onClick={() => fill("kyla@genzarchives.test")} disabled={locked}>Fill as user</button>
              <button type="button" className="a-chip" onClick={() => fill("admin@genzarchives.test")} disabled={locked}>Fill as admin</button>
            </div>
          </div>
          <p className="a-note in-up" style={{ ["--i" as string]: 5 } as CSSProperties}>
            New here? <button type="button" onClick={() => onSwitch("signup")}>Create an account</button>
          </p>
>>>>>>> development
        </>
      )}

      {view === "forgot" && (
        <>
          <Kinetic key="forgot" text="Reset password." play />
          <p className="sub">Enter the email you signed up with and we will send you a link to reset your password.</p>
          <form className="a-form" onSubmit={submitForgot} noValidate aria-busy={pending || undefined}>
            <fieldset className="a-set" disabled={locked}>
              <div className={`a-field ${fieldErr.email ? "invalid" : ""}`}>
                <label htmlFor="l-forgot-email">Email</label>
                <div className="a-input">
                  <input
<<<<<<< HEAD
                    id="l-forgot-email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (fieldErr.email) setFieldErr((f) => ({ ...f, email: undefined })); }}
=======
                    id="l-forgot-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErr.email) setFieldErr((f) => ({ ...f, email: undefined }));
                    }}
>>>>>>> development
                    placeholder="you@email.com"
                    aria-invalid={fieldErr.email ? true : undefined}
                    aria-describedby={fieldErr.email ? "l-forgot-err" : undefined}
                  />
                </div>
                <FieldError id="l-forgot-err" message={fieldErr.email} />
              </div>
              <MagneticButton disabled={busy} loading={pending} loadingText="Sending…">Send reset link</MagneticButton>
            </fieldset>
          </form>
<<<<<<< HEAD
          <p className="a-note"><button type="button" onClick={back}>Back to log in</button></p>
=======
          <p className="a-note">
            <button type="button" onClick={back}>Back to log in</button>
          </p>
>>>>>>> development
        </>
      )}

      {view === "sent" && (
        <>
          <Kinetic key="sent" text="Check your inbox." play />
          <p className="sub" role="status">
            If an account exists for <b>{email.trim()}</b>, a reset link is on its way. This demo does not send real emails.
          </p>
<<<<<<< HEAD
          <p className="a-note"><button type="button" onClick={back}>Back to log in</button></p>
=======
          <p className="a-note">
            <button type="button" onClick={back}>Back to log in</button>
          </p>
>>>>>>> development
        </>
      )}
    </div>
  );
}

function SignupFace({ active, played, onDone, onSwitch, busy, agreed, setAgreed, openTerms }: FaceProps & TermsProps) {
  const { signup } = useStore();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touchedConfirm, setTouchedConfirm] = useState(false);
<<<<<<< HEAD
  type Errs = { username?: string; email?: string; password?: string; confirm?: string; terms?: string };
=======
  type Errs = { username?: string; email?: string; password?: string; confirm?: string };
>>>>>>> development
  const [fieldErr, setFieldErr] = useState<Errs>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [pending, setPending] = useState(false);
  const timer = useRef(0);
  const pw = checkPassword(password);
  const locked = busy || pending;
  useEffect(() => () => window.clearTimeout(timer.current), []);

<<<<<<< HEAD
  const clear = (k: keyof Errs) => { if (fieldErr[k]) setFieldErr((f) => ({ ...f, [k]: undefined })); };
=======
  const clear = (k: keyof Errs) => {
    if (fieldErr[k]) setFieldErr((f) => ({ ...f, [k]: undefined }));
  };
  // Live match feedback for the confirm field: only after the user has left it once (or tried to submit).
>>>>>>> development
  const mismatch = confirm.length > 0 && confirm !== password;
  const confirmError = fieldErr.confirm ?? (mismatch && touchedConfirm ? "Passwords do not match." : undefined);
  const confirmOk = confirm.length > 0 && !mismatch && pw.ok;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const errs: Errs = {};
    const name = username.trim();
    if (!name) errs.username = "Enter a username.";
    else if (name.length < 3) errs.username = "Username must be at least 3 characters.";
    else if (!USERNAME_RE.test(name)) errs.username = "Use letters, numbers, dots, or underscores only.";
    if (!email.trim()) errs.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email.trim())) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Enter a password.";
    else if (!pw.ok) errs.password = `Password needs ${listJoin(pw.missing)}.`;
    if (!confirm) errs.confirm = "Confirm your password.";
    else if (confirm !== password) errs.confirm = "Passwords do not match.";
<<<<<<< HEAD
    if (!agreed) errs.terms = "Agree to the Terms and Privacy Notice to create an account.";
    setFieldErr(errs);
    setTouchedConfirm(true);
    const first = errs.username ? "s-username" : errs.email ? "s-email" : errs.password ? "s-password" : errs.confirm ? "s-confirm" : errs.terms ? "s-terms" : null;
    if (first) { setError(null); document.getElementById(first)?.focus(); return; }
=======
    setFieldErr(errs);
    setTouchedConfirm(true);
    const first = errs.username ? "s-username" : errs.email ? "s-email" : errs.password ? "s-password" : errs.confirm ? "s-confirm" : null;
    if (first) {
      setError(null);
      document.getElementById(first)?.focus();
      return;
    }
>>>>>>> development
    setError(null);
    setPending(true);
    timer.current = window.setTimeout(() => {
      const res = signup(username, email, password);
      setPending(false);
      if (!res.ok) {
        setError(res.error ?? "Something went wrong. Try again.");
        setErrKey((k) => k + 1);
        return;
      }
      onDone(name, "signup");
    }, AUTH_LATENCY);
  };

  return (
    <div className="face face-back" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />
      <Kinetic text="Join the archive." play={active || played} />
      <p className="sub">Free account. Every word you submit is checked by an admin before it goes live.</p>
      <form className="a-form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
        <fieldset className="a-set" disabled={locked}>
<<<<<<< HEAD
          {error && <div className="a-error" key={errKey} role="alert">{error}</div>}
=======
          {error && (
            <div className="a-error" key={errKey} role="alert">
              {error}
            </div>
          )}
>>>>>>> development
          <div className={`a-field ${fieldErr.username ? "invalid" : ""}`}>
            <label htmlFor="s-username">Username</label>
            <div className="a-input">
              <input
<<<<<<< HEAD
                id="s-username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                value={username} maxLength={24}
                onChange={(e) => { setUsername(e.target.value); clear("username"); }}
=======
                id="s-username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                maxLength={24}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clear("username");
                }}
>>>>>>> development
                placeholder="Your username"
                aria-invalid={fieldErr.username ? true : undefined}
                aria-describedby={fieldErr.username ? "s-username-err" : undefined}
              />
            </div>
            <FieldError id="s-username-err" message={fieldErr.username} />
          </div>
          <div className={`a-field ${fieldErr.email ? "invalid" : ""}`}>
            <label htmlFor="s-email">Email</label>
            <div className="a-input">
              <input
<<<<<<< HEAD
                id="s-email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                value={email}
                onChange={(e) => { setEmail(e.target.value); clear("email"); }}
=======
                id="s-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clear("email");
                }}
>>>>>>> development
                placeholder="you@email.com"
                aria-invalid={fieldErr.email ? true : undefined}
                aria-describedby={fieldErr.email ? "s-email-err" : undefined}
              />
            </div>
            <FieldError id="s-email-err" message={fieldErr.email} />
          </div>
          <div className={`a-field ${fieldErr.password ? "invalid" : ""}`}>
            <label htmlFor="s-password">Password</label>
            <PasswordInput
              id="s-password"
              value={password}
<<<<<<< HEAD
              onChange={(v) => { setPassword(v); clear("password"); }}
              autoComplete="new-password"
              invalid={!!fieldErr.password}
              describedBy={password ? "s-password-note" : undefined}
            />
            {password && (
              <div className="strength-wrap">
                <div className="strength" data-level={pw.level} aria-hidden="true"><i /><i /><i /></div>
                <p className="strength-note" id="s-password-note" aria-live="polite">
                  <b className="lvl">{STRENGTH_LABEL[pw.level]}.</b> {pw.ok ? "Nice, that meets every requirement." : `Add ${listJoin(pw.missing)}.`}
                </p>
              </div>
            )}
            <FieldError id="s-password-err" message={password ? undefined : fieldErr.password} />
=======
              onChange={(v) => {
                setPassword(v);
                clear("password");
              }}
              autoComplete="new-password"
              invalid={!!fieldErr.password}
              describedBy="s-password-note"
            />
            <div className="strength" data-level={pw.level} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <p className="strength-note" id="s-password-note" aria-live="polite">
              {password ? (
                <>
                  <b className="lvl">{STRENGTH_LABEL[pw.level]}.</b> {pw.ok ? "Nice, that meets every requirement." : `Add ${listJoin(pw.missing)}.`}
                </>
              ) : (
                "Use 8 or more characters with upper and lowercase letters, a number, and a symbol."
              )}
            </p>
            <FieldError id="s-password-err" message={fieldErr.password} />
>>>>>>> development
          </div>
          <div className={`a-field ${confirmError ? "invalid" : ""}`}>
            <label htmlFor="s-confirm">Confirm password</label>
            <div onBlur={() => confirm && setTouchedConfirm(true)}>
              <PasswordInput
                id="s-confirm"
                value={confirm}
<<<<<<< HEAD
                onChange={(v) => { setConfirm(v); clear("confirm"); }}
=======
                onChange={(v) => {
                  setConfirm(v);
                  clear("confirm");
                }}
>>>>>>> development
                autoComplete="new-password"
                placeholder="Re-enter your password"
                invalid={!!confirmError}
                describedBy="s-confirm-note"
              />
            </div>
            <div id="s-confirm-note" aria-live="polite">
              {confirmError ? <FieldError id="s-confirm-err" message={confirmError} /> : confirmOk ? <p className="field-ok">Passwords match.</p> : null}
            </div>
          </div>
<<<<<<< HEAD
          <div className={`a-field ${fieldErr.terms ? "invalid" : ""}`}>
            <div className="a-check">
              <input
                id="s-terms"
                type="checkbox"
                checked={agreed}
                onChange={(e) => { setAgreed(e.target.checked); clear("terms"); }}
                aria-invalid={fieldErr.terms ? true : undefined}
                aria-describedby={fieldErr.terms ? "s-terms-err" : undefined}
              />
              <label htmlFor="s-terms">
                I agree to the{" "}
                <button type="button" className="a-link" onClick={(e) => openTerms(e.currentTarget)}>Terms</button>{" "}
                and{" "}
                <button type="button" className="a-link" onClick={(e) => openTerms(e.currentTarget)}>Privacy Notice</button>
                , and I consent to my data being processed as described.
              </label>
            </div>
            <FieldError id="s-terms-err" message={fieldErr.terms} />
          </div>
=======
>>>>>>> development
          <MagneticButton disabled={busy} loading={pending} loadingText="Creating account…">Create account</MagneticButton>
        </fieldset>
      </form>
      <p className="a-note">
        Already have an account? <button type="button" onClick={() => onSwitch("login")} disabled={locked}>Log in</button>
      </p>
    </div>
  );
}

function Tabs({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  return (
    <div className="mode-tabs" role="group" aria-label="Log in or sign up">
      <span className="slider" />
      <button type="button" onClick={() => onSwitch("login")}>Log in</button>
      <button type="button" onClick={() => onSwitch("signup")}>Sign up</button>
    </div>
  );
}

/* ---------- terms and privacy dialog ---------- */
function TermsDialog({ onClose, onAgree }: { onClose: () => void; onAgree: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && el) {
        const items = Array.from(el.querySelectorAll<HTMLElement>("button"));
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="a-modal" onClick={onClose}>
      <div className="a-dialog" ref={ref} role="dialog" aria-modal="true" aria-labelledby="terms-title" onClick={(e) => e.stopPropagation()}>
        <div className="a-dialog-head">
          <h2 id="terms-title">Terms and Privacy Notice</h2>
          <button type="button" className="a-dialog-x" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
        </div>
        <div className="a-dialog-body" tabIndex={0}>
          <h3>Terms of use</h3>
          <ul>
            <li>genzarchives is a community dictionary of Gen Z slang. You can browse without an account.</li>
            <li>Words you submit are reviewed by an admin before they are published. We may edit, reject, or remove any entry.</li>
            <li>Submit only your own definitions and examples. Do not post hateful, harassing, or unlawful content.</li>
            <li>You are responsible for your account and for keeping your password private.</li>
          </ul>
          <h3>Privacy notice</h3>
          <p>We process personal data in line with the Philippine Data Privacy Act of 2012 (RA 10173).</p>
          <ul>
            <li><b>What we collect:</b> your username, email address, and the words you submit.</li>
            <li><b>Why:</b> to run your account, show your submissions, and let admins review them.</li>
            <li><b>Who sees it:</b> your username appears with words you submit. Your email is visible only to admins.</li>
            <li><b>Your rights:</b> you can ask to access, correct, or delete your data at any time.</li>
          </ul>
          <p className="a-dialog-note">This is the MVP draft text. It will be replaced by the final notice before launch.</p>
        </div>
        <div className="a-dialog-foot">
          <button type="button" className="a-chip" onClick={onClose}>Close</button>
          <button type="button" className="a-chip a-chip-solid" onClick={onAgree}>I agree</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- skeleton ---------- */
function AuthSkeleton({ mode, leaving }: { mode: Mode; leaving: boolean }) {
  const fields = mode === "signup" ? 4 : 2;
  return (
    <div className={`a-skel ${leaving ? "leaving" : ""}`} role="status" aria-label="Loading">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="a-skel-in">
        <i className="sk sk-tabs" />
        <i className="sk sk-title" />
        <i className="sk sk-line" />
        <i className="sk sk-line short" />
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="sk-field">
            <i className="sk sk-label" />
            <i className="sk sk-input" />
          </div>
        ))}
        <i className="sk sk-btn" />
        <i className="sk sk-line short" />
      </div>
    </div>
  );
}

/* ---------- skeleton shown while the auth card loads ---------- */
function AuthSkeleton({ mode, leaving }: { mode: Mode; leaving: boolean }) {
  const fields = mode === "signup" ? 4 : 2;
  return (
    <div className={`a-skel ${leaving ? "leaving" : ""}`} role="status" aria-label="Loading">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="a-skel-in">
        <i className="sk sk-tabs" />
        <i className="sk sk-title" />
        <i className="sk sk-line" />
        <i className="sk sk-line short" />
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="sk-field">
            <i className="sk sk-label" />
            <i className="sk sk-input" />
          </div>
        ))}
        <i className="sk sk-btn" />
        <i className="sk sk-line short" />
      </div>
    </div>
  );
}

/* ---------- the stage ---------- */
export default function AuthExperience({ initialMode }: { initialMode: Mode }) {
  const { currentUser, ready } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
<<<<<<< HEAD
  const [warm, setWarm] = useState(false);
  const [skel, setSkel] = useState(true);
  const loaded = ready && warm;
=======
  // Skeleton: shown until the store is ready, for at least a beat so it never just flashes.
  const [warm, setWarm] = useState(false);
  const [skel, setSkel] = useState(true);
  const loaded = ready && warm;
  // The card is only as tall as the face you are looking at (no empty space under the shorter one).
>>>>>>> development
  const flipRef = useRef<HTMLDivElement | null>(null);
  const [heights, setHeights] = useState({ login: 0, signup: 0 });
  const [played, setPlayed] = useState<Record<Mode, boolean>>({ login: true, signup: initialMode === "signup" });
  const [agreed, setAgreed] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const termsTrigger = useRef<HTMLElement | null>(null);

  const words = useMemo(buildWords, []);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pointer = useRef({ x: -9999, y: -9999, inside: false });

  useEffect(() => {
    if (currentUser) router.replace(nextPath());
  }, [currentUser, router]);

  useEffect(() => {
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setWarm(true), quick ? 0 : 650);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => setSkel(false), 450);
    return () => window.clearTimeout(t);
  }, [loaded]);

  useIsoLayoutEffect(() => {
    const root = flipRef.current;
    if (!root) return;
    const front = root.querySelector<HTMLElement>(".face-front");
    const back = root.querySelector<HTMLElement>(".face-back");
    const measure = () =>
      setHeights((prev) => {
        const n = { login: front?.offsetHeight ?? 0, signup: back?.offsetHeight ?? 0 };
        return prev.login === n.login && prev.signup === n.signup ? prev : n;
      });
    measure();
    const ro = new ResizeObserver(measure);
    if (front) ro.observe(front);
    if (back) ro.observe(back);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const t = window.setTimeout(() => document.getElementById(mode === "login" ? "l-email" : "s-username")?.focus({ preventScroll: true }), 650);
    return () => window.clearTimeout(t);
  }, [mode, loaded]);

<<<<<<< HEAD
=======
  useEffect(() => {
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setWarm(true), quick ? 0 : 650);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => setSkel(false), 450);
    return () => window.clearTimeout(t);
  }, [loaded]);

  useIsoLayoutEffect(() => {
    const root = flipRef.current;
    if (!root) return;
    const front = root.querySelector<HTMLElement>(".face-front");
    const back = root.querySelector<HTMLElement>(".face-back");
    const measure = () =>
      setHeights((prev) => {
        const n = { login: front?.offsetHeight ?? 0, signup: back?.offsetHeight ?? 0 };
        return prev.login === n.login && prev.signup === n.signup ? prev : n;
      });
    measure();
    const ro = new ResizeObserver(measure);
    if (front) ro.observe(front);
    if (back) ro.observe(back);
    return () => ro.disconnect();
  }, []);

  // Keyboard users (and desktop) land in the first field of the face they are on.
  useEffect(() => {
    if (!loaded || done) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const t = window.setTimeout(() => document.getElementById(mode === "login" ? "l-email" : "s-username")?.focus({ preventScroll: true }), 650);
    return () => window.clearTimeout(t);
  }, [mode, loaded, done]);

  // One rAF loop: parallax + repel + highlight near words. Writes transforms only.
>>>>>>> development
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = words.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0, near: false }));
    let W = window.innerWidth;
    let H = window.innerHeight;
    const onResize = () => { W = window.innerWidth; H = window.innerHeight; };
    window.addEventListener("resize", onResize);
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 14) return;
      last = t;
      const p = pointer.current;
      const px = p.inside ? p.x : W / 2;
      const py = p.inside ? p.y : H / 2;
      for (let i = 0; i < words.length; i++) {
        const el = wordRefs.current[i];
        if (!el) continue;
        const w = words[i];
        const s = state[i];
        const bx = (w.x / 100) * W;
        const by = (w.y / 100) * H;
        const tx = -((px / W - 0.5) * 46 * w.depth);
        const ty = -((py / H - 0.5) * 34 * w.depth);
        let fx = (tx - s.ox) * 0.06;
        let fy = (ty - s.oy) * 0.06;
        let near = false;
        if (p.inside) {
          const dx = bx + s.ox - px;
          const dy = by + s.oy - py;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 200) {
            const f = (1 - dist / 200) ** 2 * 3.4;
            fx += (dx / dist) * f;
            fy += (dy / dist) * f;
          }
          near = dist < 150;
        }
        s.vx = (s.vx + fx) * 0.84;
        s.vy = (s.vy + fy) * 0.84;
        s.ox += s.vx;
        s.oy += s.vy;
        el.style.transform = `translate3d(${s.ox.toFixed(1)}px, ${s.oy.toFixed(1)}px, 0)`;
        if (near !== s.near) { s.near = near; el.dataset.near = near ? "1" : "0"; }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [words]);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    pointer.current = { x: e.clientX, y: e.clientY, inside: true };
    const spot = spotRef.current;
    if (spot) spot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    rootRef.current?.classList.add("hovering");
  };
  const onPointerLeave = () => { pointer.current.inside = false; rootRef.current?.classList.remove("hovering"); };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setPlayed((p) => ({ ...p, [next]: true }));
    window.history.replaceState(null, "", (next === "login" ? "/login" : "/signup") + window.location.search);
  };

  const onDone = (_name: string, _kind: Mode) => {
    router.push(nextPath());
  };

  const busy = false;

  return (
    <div ref={rootRef} className="auth" data-mode={mode} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      <div className="auth-bg" aria-hidden="true">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="spot" ref={spotRef} />
      </div>

      <div className="field-words" aria-hidden="true">
        {words.map((w, i) => (
          <span
            key={w.text}
            className={`w ${i % 3 === 0 ? "hide-sm" : ""}`}
            ref={(el) => { wordRefs.current[i] = el; }}
            style={{ left: `${w.x}%`, top: `${w.y}%` }}
          >
            <span className="w-mid" style={{ ["--bx" as string]: w.bx, ["--by" as string]: w.by } as CSSProperties}>
              <span
                className="w-in"
                style={{ ["--s" as string]: `${w.size}px`, ["--r" as string]: `${w.rot}deg`, ["--dur" as string]: `${w.dur}s`, ["--delay" as string]: `${w.delay}s`, ["--enter" as string]: `${w.enter}s`, translate: "-50% -50%" } as CSSProperties}
              >
                {w.text}
              </span>
            </span>
          </span>
        ))}
      </div>

      <header className="auth-top">
        <Link href="/" className="auth-logo"><Logo variant="dark" height={42} /></Link>
        <Link href="/" className="auth-back">Back to the site</Link>
      </header>

      <div className={`card3d ${loaded ? "" : "is-loading"}`}>
        {skel && <AuthSkeleton mode={initialMode} leaving={loaded} />}
        <div className="flipper" ref={flipRef} style={{ height: heights[mode] || undefined }}>
          <LoginFace active={mode === "login"} played={played.login} onDone={onDone} onSwitch={switchMode} busy={busy} />
          <SignupFace
            active={mode === "signup"}
            played={played.signup}
            onDone={onDone}
            onSwitch={switchMode}
            busy={busy}
            agreed={agreed}
            setAgreed={setAgreed}
            openTerms={(t) => { termsTrigger.current = t; setTermsOpen(true); }}
          />
        </div>
      </div>

      {termsOpen && (
        <TermsDialog
          onClose={() => { setTermsOpen(false); window.setTimeout(() => termsTrigger.current?.focus(), 0); }}
          onAgree={() => { setAgreed(true); setTermsOpen(false); window.setTimeout(() => termsTrigger.current?.focus(), 0); }}
        />
      )}
    </div>
  );
}
