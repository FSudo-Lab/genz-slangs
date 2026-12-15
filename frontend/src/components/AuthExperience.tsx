"use client";

import Logo from "@/components/Logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { useStore } from "@/lib/store";
import { checkPassword, listJoin, STRENGTH_LABEL } from "@/lib/password";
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
  x: number; // % of width
  y: number; // % of height
  size: number; // rem-ish base px
  depth: number; // 0.3 (far) .. 1 (near)
  rot: number;
  dur: number;
  delay: number;
  enter: number;
  bx: number;
  by: number;
}

// Deterministic jittered grid → identical on server and client (no hydration mismatch).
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
      text,
      x,
      y,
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

const CONFETTI_COLORS = ["#ffe94a", "#ff7ac6", "#f6f3ff", "#38e1ff", "#15122e"];

interface Piece { tx: number; ty: number; rot: number; c: string; w: number; h: number; d: number }

function makeConfetti(): Piece[] {
  return Array.from({ length: 46 }, () => {
    const a = Math.random() * Math.PI * 2;
    const dist = 160 + Math.random() * 320;
    return {
      tx: Math.cos(a) * dist,
      ty: Math.sin(a) * dist - 80,
      rot: (Math.random() - 0.5) * 900,
      c: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      w: 8 + Math.random() * 10,
      h: 5 + Math.random() * 8,
      d: Math.random() * 0.15,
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

/** Where to go after auth. Only same-site paths are allowed. */
function nextPath(): string {
  if (typeof window === "undefined") return "/archive";
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") && !n.startsWith("/signup") ? n : "/archive";
}

/* ---------- validation (client side; the API must enforce the same rules later) ---------- */
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const GMAIL_RE = /^[a-z0-9._%+\-]+@gmail\.com$/i;
const USERNAME_RE = /^[A-Za-z0-9._]+$/;
/** Simulated network time. Replace the timeout with the real API call once the backend exists. */
const AUTH_LATENCY = 750;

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
      {loading ? (
        <>
          <span className="spin" aria-hidden="true" />
          {loadingText}
        </>
      ) : (
        children
      )}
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
  onGoogle: (trigger: HTMLElement | null) => void;
  googleBusy: boolean;
  googleError: string | null;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.12A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.27A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.12Z" />
      <path fill="#EA4335" d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.12c.95-2.84 3.6-4.95 6.72-4.95Z" />
    </svg>
  );
}

function GoogleAuthBlock({
  disabled,
  loading,
  error,
  onClick,
}: {
  disabled: boolean;
  loading: boolean;
  error: string | null;
  onClick: (trigger: HTMLElement | null) => void;
}) {
  return (
    <div className="a-google-wrap">
      <div className="a-or" aria-hidden="true">
        <span>or</span>
      </div>
      {error && (
        <div className="a-error" role="alert">
          {error}
        </div>
      )}
      <button
        type="button"
        className={`a-google ${loading ? "loading" : ""}`}
        disabled={disabled || loading}
        onClick={(e) => onClick(e.currentTarget)}
      >
        {loading ? (
          <>
            <span className="spin" aria-hidden="true" />
            Connecting to Google…
          </>
        ) : (
          <>
            <GoogleIcon />
            <span>Sign in with Google</span>
          </>
        )}
      </button>
    </div>
  );
}

interface TermsProps {
  agreed: boolean;
  setAgreed: (v: boolean) => void;
  openTerms: (trigger: HTMLElement | null) => void;
}

type LoginView = "login" | "forgot" | "sent";

/** ?reset=1 after a successful password reset; ?forgot=1 opens the reset form (from an expired link). */
function loginParam(name: string): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get(name) === "1";
}

function LoginFace({ active, played, onDone, onSwitch, busy, onGoogle, googleBusy, googleError }: FaceProps) {
  const { login, forgotPassword } = useStore();
  const [view, setView] = useState<LoginView>("login");
  const [resetDone, setResetDone] = useState(false);
  // Read the URL after mount (the first render happens on the server, where there is no URL).
  useEffect(() => {
    if (loginParam("reset")) setResetDone(true);
    if (loginParam("forgot")) setView("forgot");
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [pending, setPending] = useState(false);
  const timer = useRef(0);
  const locked = busy || pending;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Leaving this face resets it to the plain log in form.
  useEffect(() => {
    if (!active) {
      setView("login");
      setFieldErr({});
      setError(null);
    }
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
    setError(null);
    later(() => {
      void (async () => {
        const res = await login(email, password);
        setPending(false);
        if (!res.ok) {
          setError("Incorrect email or password.");
          setErrKey((k) => k + 1);
          return;
        }
        onDone(res.username ?? "friend", "login");
      })();
    });
  };

  const submitForgot = (e: FormEvent) => {
    e.preventDefault();
    if (locked || !checkEmail("l-forgot-email")) return;
    setError(null);
    later(() => {
      void (async () => {
        const res = await forgotPassword(email);
        setPending(false);
        if (!res.ok) {
          setError(res.error ?? "We couldn't send the reset email. Try again.");
          setErrKey((k) => k + 1);
          return;
        }
        setView("sent");
      })();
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
  };

  return (
    <div className="face face-front" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />

      {view === "login" && (
        <>
          <Kinetic text="Welcome back." play={active || played} />
          <p className="sub in-up" style={{ ["--i" as string]: 0 } as CSSProperties}>Log in to submit slang and see where your words stand.</p>
          {resetDone && (
            <p className="a-success" role="status">
              Your password has been reset. Log in with your new password.
            </p>
          )}
          <form className="a-form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
            <fieldset className="a-set" disabled={locked}>
              {error && (
                <div className="a-error" key={errKey} role="alert">
                  {error}
                </div>
              )}
              <div className={`a-field in-up ${fieldErr.email ? "invalid" : ""}`} style={{ ["--i" as string]: 1 } as CSSProperties}>
                <label htmlFor="l-email">Email</label>
                <div className="a-input">
                  <input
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
                    placeholder="you@email.com"
                    aria-invalid={fieldErr.email ? true : undefined}
                    aria-describedby={fieldErr.email ? "l-email-err" : undefined}
                  />
                </div>
                <FieldError id="l-email-err" message={fieldErr.email} />
              </div>
              <div className={`a-field in-up ${fieldErr.password ? "invalid" : ""}`} style={{ ["--i" as string]: 2 } as CSSProperties}>
                <label htmlFor="l-password">Password</label>
                <PasswordInput
                  id="l-password"
                  value={password}
                  onChange={(v) => {
                    setPassword(v);
                    if (fieldErr.password) setFieldErr((f) => ({ ...f, password: undefined }));
                  }}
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
          <GoogleAuthBlock disabled={locked} loading={googleBusy} error={googleError} onClick={onGoogle} />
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
              <button type="button" className="a-chip" onClick={() => fill("kyla@genarchives.test")} disabled={locked}>Fill as user</button>
              <button type="button" className="a-chip" onClick={() => fill("admin@genarchives.test")} disabled={locked}>Fill as admin</button>
            </div>
          </div>
        </>
      )}

      {view === "forgot" && (
        <>
          <Kinetic key="forgot" text="Reset password." play />
          <p className="sub">Enter the email you signed up with and we will send you a link to reset your password.</p>
          <form className="a-form" onSubmit={submitForgot} noValidate aria-busy={pending || undefined}>
            <fieldset className="a-set" disabled={locked}>
              {error && (
                <div className="a-error" key={errKey} role="alert">
                  {error}
                </div>
              )}
              <div className={`a-field ${fieldErr.email ? "invalid" : ""}`}>
                <label htmlFor="l-forgot-email">Email</label>
                <div className="a-input">
                  <input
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
          <p className="a-note">
            <button type="button" onClick={back}>Back to log in</button>
          </p>
        </>
      )}

      {view === "sent" && (
        <>
          <Kinetic key="sent" text="Check your inbox." play />
          <p className="sub" role="status">
            If an account exists for <b>{email.trim()}</b>, a reset link is on its way. It works once and expires in 1 hour. Check your spam folder if it doesn&apos;t arrive in a few minutes.
          </p>
          <p className="a-note">
            <button type="button" onClick={back}>Back to log in</button>
          </p>
        </>
      )}
    </div>
  );
}

function SignupFace({ active, played, onDone, onSwitch, busy, onGoogle, googleBusy, googleError, agreed, setAgreed, openTerms }: FaceProps & TermsProps) {
  const { signup } = useStore();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touchedConfirm, setTouchedConfirm] = useState(false);
  type Errs = { username?: string; email?: string; password?: string; confirm?: string; terms?: string };
  const [fieldErr, setFieldErr] = useState<Errs>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [pending, setPending] = useState(false);
  const timer = useRef(0);
  const pw = checkPassword(password);
  const locked = busy || pending;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const clear = (k: keyof Errs) => {
    if (fieldErr[k]) setFieldErr((f) => ({ ...f, [k]: undefined }));
  };
  // Live match feedback for the confirm field: only after the user has left it once (or tried to submit).
  const mismatch = confirm.length > 0 && confirm !== password;
  const confirmError = fieldErr.confirm ?? (mismatch && touchedConfirm ? "Passwords do not match." : undefined);
  const confirmOk = confirm.length > 0 && !mismatch && pw.ok;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const errs: Errs = {};
    const name = username.trim();
    if (!name) errs.username = "Enter a username.";
    else if (name.length < 5) errs.username = "Username must be at least 5 characters.";
    else if (!USERNAME_RE.test(name)) errs.username = "Use letters, numbers, dots, or underscores only.";
    if (!email.trim()) errs.email = "Enter your email address.";
    else if (!GMAIL_RE.test(email.trim())) errs.email = "Use a Gmail address (name@gmail.com).";
    if (!password) errs.password = "Enter a password.";
    else if (!pw.ok) errs.password = `Password needs ${listJoin(pw.missing)}.`;
    if (!confirm) errs.confirm = "Confirm your password.";
    else if (confirm !== password) errs.confirm = "Passwords do not match.";
    if (!agreed) errs.terms = "Agree to the Terms and Privacy Notice to create an account.";
    setFieldErr(errs);
    setTouchedConfirm(true);
    const first = errs.username ? "s-username" : errs.email ? "s-email" : errs.password ? "s-password" : errs.confirm ? "s-confirm" : errs.terms ? "s-terms" : null;
    if (first) {
      setError(null);
      document.getElementById(first)?.focus();
      return;
    }
    setError(null);
    setPending(true);
    timer.current = window.setTimeout(() => {
      void (async () => {
        const res = await signup(username, email, password);
        setPending(false);
        if (!res.ok) {
          setError(res.error ?? "Something went wrong. Try again.");
          setErrKey((k) => k + 1);
          return;
        }
        onDone(name, "signup");
      })();
    }, AUTH_LATENCY);
  };

  return (
    <div className="face face-back" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />
      <Kinetic text="Join the archive." play={active || played} />
      <p className="sub">Free account. Every word you submit is checked by an admin before it goes live.</p>
      <form className="a-form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
        <fieldset className="a-set" disabled={locked}>
          {error && (
            <div className="a-error" key={errKey} role="alert">
              {error}
            </div>
          )}
          <div className={`a-field ${fieldErr.username ? "invalid" : ""}`}>
            <label htmlFor="s-username">Username</label>
            <div className="a-input">
              <input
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
                placeholder="you@gmail.com"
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
              onChange={(v) => {
                setPassword(v);
                clear("password");
              }}
              autoComplete="new-password"
              invalid={!!fieldErr.password}
              describedBy={password ? "s-password-note" : undefined}
            />
            {password && (
              <div className="strength-wrap">
                <div className="strength" data-level={pw.level} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <p className="strength-note" id="s-password-note" aria-live="polite">
                  <b className="lvl">{STRENGTH_LABEL[pw.level]}.</b> {pw.ok ? "Nice, that meets every requirement." : `Add ${listJoin(pw.missing)}.`}
                </p>
              </div>
            )}
            <FieldError id="s-password-err" message={password ? undefined : fieldErr.password} />
          </div>
          <div className={`a-field ${confirmError ? "invalid" : ""}`}>
            <label htmlFor="s-confirm">Confirm password</label>
            <div onBlur={() => confirm && setTouchedConfirm(true)}>
              <PasswordInput
                id="s-confirm"
                value={confirm}
                onChange={(v) => {
                  setConfirm(v);
                  clear("confirm");
                }}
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
          <div className={`a-field ${fieldErr.terms ? "invalid" : ""}`}>
            <div className="a-check">
              <input
                id="s-terms"
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  clear("terms");
                }}
                aria-invalid={fieldErr.terms ? true : undefined}
                aria-describedby={fieldErr.terms ? "s-terms-err" : undefined}
              />
              <label htmlFor="s-terms">
                I agree to the{" "}
                <button type="button" className="a-link" onClick={(e) => openTerms(e.currentTarget)}>
                  Terms
                </button>{" "}
                and{" "}
                <button type="button" className="a-link" onClick={(e) => openTerms(e.currentTarget)}>
                  Privacy Notice
                </button>
                , and I consent to my data being processed as described.
              </label>
            </div>
            <FieldError id="s-terms-err" message={fieldErr.terms} />
          </div>
          <MagneticButton disabled={busy} loading={pending} loadingText="Creating account…">Create account</MagneticButton>
        </fieldset>
      </form>
      <GoogleAuthBlock disabled={locked} loading={googleBusy} error={googleError} onClick={onGoogle} />
      <p className="a-note">
        Already have an account? <button type="button" onClick={() => onSwitch("login")} disabled={locked}>Log in</button>
      </p>
    </div>
  );
}

function Tabs({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  // The slider position comes from the .auth[data-mode] ancestor via CSS.
  return (
    <div className="mode-tabs" role="group" aria-label="Log in or sign up">
      <span className="slider" />
      <button type="button" onClick={() => onSwitch("login")}>
        Log in
      </button>
      <button type="button" onClick={() => onSwitch("signup")}>
        Sign up
      </button>
    </div>
  );
}

/* ---------- local Google account chooser (used only when Supabase OAuth is not configured) ---------- */
function GoogleDialog({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (name: string, isNew: boolean) => void;
}) {
  const { users, loginWithGoogle } = useStore();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const signInEmail = async (targetEmail: string, displayName?: string) => {
    const clean = targetEmail.trim().toLowerCase();
    if (!clean || !EMAIL_RE.test(clean)) {
      setErr("Enter a valid Google email address.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    const res = await loginWithGoogle(clean, displayName);
    setSubmitting(false);
    if (!res.ok) {
      setErr(res.error ?? "Google sign-in failed. Try again.");
      return;
    }
    onSuccess(res.username ?? clean.split("@")[0], Boolean(res.isNewUser));
  };

  const quickUsers = users.filter((u) => Boolean(u.email)).slice(0, 4);

  return (
    <div className="a-modal" onClick={() => !submitting && onClose()}>
      <div className="a-dialog" role="dialog" aria-modal="true" aria-labelledby="g-dialog-title" onClick={(e) => e.stopPropagation()}>
        <div className="a-dialog-head">
          <div className="g-head-brand">
            <GoogleIcon />
            <h2 id="g-dialog-title">Sign in with Google</h2>
          </div>
          <button type="button" className="a-dialog-x" aria-label="Close" disabled={submitting} onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="a-dialog-body">
          <p className="a-dialog-note">
            Choose an existing account or enter any Google email. New accounts are registered automatically as Registered Users; existing emails open their current account without creating a duplicate.
          </p>
          {err && (
            <div className="a-error" role="alert" style={{ marginTop: 8 }}>
              {err}
            </div>
          )}
          {quickUsers.length > 0 && (
            <div className="g-acct-list" role="group" aria-label="Existing accounts">
              {quickUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="g-acct"
                  disabled={submitting}
                  onClick={() => void signInEmail(u.email, u.username)}
                >
                  <span className="g-acct-avatar" aria-hidden="true">
                    {u.username[0].toUpperCase()}
                  </span>
                  <span className="g-acct-meta">
                    <strong>{u.username}</strong>
                    <small>{u.email}</small>
                  </span>
                  <span className="g-acct-role">{u.role}</span>
                </button>
              ))}
            </div>
          )}
          <form
            className="g-form"
            onSubmit={(e) => {
              e.preventDefault();
              void signInEmail(email, name);
            }}
            noValidate
          >
            <div className="a-field">
              <label htmlFor="g-email">Use another Google account</label>
              <div className="a-input">
                <input
                  id="g-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (err) setErr(null);
                  }}
                  placeholder="name@gmail.com"
                  disabled={submitting}
                />
              </div>
            </div>
            <div className="a-field">
              <label htmlFor="g-name">Display name (optional, for new accounts)</label>
              <div className="a-input">
                <input
                  id="g-name"
                  type="text"
                  value={name}
                  maxLength={24}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. alex_rivera"
                  disabled={submitting}
                />
              </div>
            </div>
            <div className="g-actions">
              <button type="submit" className="a-chip a-chip-solid" disabled={submitting}>
                {submitting ? "Signing in…" : "Continue with Google"}
              </button>
              <button type="button" className="a-chip" disabled={submitting} onClick={onClose}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ---------- terms and privacy dialog (rendered at stage level, outside the flipping card) ---------- */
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
            <li>Gen Archives is a community dictionary of modern slang. You can browse without an account.</li>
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
  const { currentUser, ready, getGoogleAuthConfig } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  // Skeleton: shown until the store is ready, for at least a beat so it never just flashes.
  const [warm, setWarm] = useState(false);
  const [skel, setSkel] = useState(true);
  const loaded = ready && warm;
  // The card is only as tall as the face you are looking at (no empty space under the shorter one).
  const flipRef = useRef<HTMLDivElement | null>(null);
  const [heights, setHeights] = useState({ login: 0, signup: 0 });
  const [played, setPlayed] = useState<Record<Mode, boolean>>({ login: true, signup: initialMode === "signup" });
  const [done, setDone] = useState<{ name: string; kind: Mode } | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const termsTrigger = useRef<HTMLElement | null>(null);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const googleTrigger = useRef<HTMLElement | null>(null);

  const handleGoogle = (trigger: HTMLElement | null) => {
    googleTrigger.current = trigger;
    setGoogleError(null);
    setGoogleBusy(true);
    void (async () => {
      try {
        const cfg = await getGoogleAuthConfig(`${window.location.origin}/auth/callback`);
        if (cfg.mode === "supabase" && cfg.authorizeUrl) {
          try {
            sessionStorage.setItem("gen-archives:oauth-next", nextPath());
          } catch {
            /* storage blocked */
          }
          window.location.assign(cfg.authorizeUrl);
          return;
        }
        setGoogleBusy(false);
        setGoogleOpen(true);
      } catch {
        setGoogleBusy(false);
        setGoogleError("Couldn't start Google sign-in. Make sure the API is running and try again.");
      }
    })();
  };

  const words = useMemo(buildWords, []);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pointer = useRef({ x: -9999, y: -9999, inside: false });
  const timers = useRef<number[]>([]);

  // Redirect if already signed in (but not while the success animation plays).
  useEffect(() => {
    if (currentUser && !done) router.replace(nextPath());
  }, [currentUser, done, router]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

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
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = words.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0, near: false }));
    let W = window.innerWidth;
    let H = window.innerHeight;
    const onResize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 14) return; // ~60fps cap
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
        // parallax target: farther words move less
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
        if (near !== s.near) {
          s.near = near;
          el.dataset.near = near ? "1" : "0";
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [words]);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    pointer.current = { x: e.clientX, y: e.clientY, inside: true };
    const spot = spotRef.current;
    if (spot) spot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    rootRef.current?.classList.add("hovering");
  };
  const onPointerLeave = () => {
    pointer.current.inside = false;
    rootRef.current?.classList.remove("hovering");
  };

  const switchMode = (next: Mode) => {
    if (done || next === mode) return;
    setMode(next);
    setPlayed((p) => ({ ...p, [next]: true }));
    window.history.replaceState(null, "", (next === "login" ? "/login" : "/signup") + window.location.search);
  };

  const onDone = (name: string, kind: Mode) => {
    setPieces(makeConfetti());
    setDone({ name, kind });
    timers.current.push(window.setTimeout(() => router.push(nextPath()), 2300));
  };

  const busy = !!done;

  return (
    <div
      ref={rootRef}
      className={`auth ${done ? "burst" : ""}`}
      data-mode={mode}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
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
            ref={(el) => {
              wordRefs.current[i] = el;
            }}
            style={{ left: `${w.x}%`, top: `${w.y}%` }}
          >
            <span className="w-mid" style={{ ["--bx" as string]: w.bx, ["--by" as string]: w.by } as CSSProperties}>
              <span
                className="w-in"
                style={
                  {
                    ["--s" as string]: `${w.size}px`,
                    ["--r" as string]: `${w.rot}deg`,
                    ["--dur" as string]: `${w.dur}s`,
                    ["--delay" as string]: `${w.delay}s`,
                    ["--enter" as string]: `${w.enter}s`,
                    translate: "-50% -50%",
                  } as CSSProperties
                }
              >
                {w.text}
              </span>
            </span>
          </span>
        ))}
      </div>

      <header className="auth-top">
        <Link href="/" className="auth-logo">
          <Logo variant="dark" height={42} />
        </Link>
        <Link href="/" className="auth-back">
          Back to the site
        </Link>
      </header>

      <div className={`card3d ${loaded ? "" : "is-loading"}`}>
        {skel && <AuthSkeleton mode={initialMode} leaving={loaded} />}
        <div className="flipper" ref={flipRef} style={{ height: heights[mode] || undefined }}>
          <LoginFace
            active={mode === "login"}
            played={played.login}
            onDone={onDone}
            onSwitch={switchMode}
            busy={busy}
            onGoogle={handleGoogle}
            googleBusy={googleBusy}
            googleError={googleError}
          />
          <SignupFace
            active={mode === "signup"}
            played={played.signup}
            onDone={onDone}
            onSwitch={switchMode}
            busy={busy}
            onGoogle={handleGoogle}
            googleBusy={googleBusy}
            googleError={googleError}
            agreed={agreed}
            setAgreed={setAgreed}
            openTerms={(t) => {
              termsTrigger.current = t;
              setTermsOpen(true);
            }}
          />
        </div>

        {done && (
          <div className="done" role="status">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" />
              <path d="M30 52 L45 66 L71 36" />
            </svg>
            <h3>{done.kind === "signup" ? `You're in, ${done.name}.` : `Welcome back, ${done.name}.`}</h3>
            <p>{nextPath() === "/submit" ? "Taking you back to your submission." : done.kind === "signup" ? "Taking you to the archive." : "Pulling up the archive."}</p>
          </div>
        )}
      </div>

      {termsOpen && (
        <TermsDialog
          onClose={() => {
            setTermsOpen(false);
            window.setTimeout(() => termsTrigger.current?.focus(), 0);
          }}
          onAgree={() => {
            setAgreed(true);
            setTermsOpen(false);
            window.setTimeout(() => termsTrigger.current?.focus(), 0);
          }}
        />
      )}

      {googleOpen && (
        <GoogleDialog
          onClose={() => {
            setGoogleOpen(false);
            window.setTimeout(() => googleTrigger.current?.focus(), 0);
          }}
          onSuccess={(name, isNew) => {
            setGoogleOpen(false);
            onDone(name, isNew ? "signup" : "login");
          }}
        />
      )}

      {done && (
        <div className="confetti" aria-hidden="true">
          {pieces.map((p, i) => (
            <i
              key={i}
              style={
                {
                  ["--tx" as string]: `${p.tx}px`,
                  ["--ty" as string]: `${p.ty}px`,
                  ["--rot" as string]: `${p.rot}deg`,
                  ["--c" as string]: p.c,
                  ["--w" as string]: `${p.w}px`,
                  ["--h" as string]: `${p.h}px`,
                  ["--d" as string]: `${p.d}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
