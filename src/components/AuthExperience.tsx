"use client";

import Logo from "@/components/Logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import { useStore } from "@/lib/store";
import "@/app/auth.css";

type Mode = "login" | "signup";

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

/* ---------- password input with an eye toggle that only appears once something is typed ---------- */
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
  id, value, onChange, autoComplete, invalid, describedBy,
}: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string; invalid?: boolean; describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  const hasText = value.length > 0;
  return (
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
        placeholder="Your password"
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
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  ) : null;
}

/* ---------- magnetic submit button ---------- */
function MagneticButton({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) {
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
    <button ref={ref} className="a-submit" type="submit" disabled={disabled} onPointerMove={move} onPointerLeave={leave}>
      {children}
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

function LoginFace({ active, played, onDone, onSwitch, busy }: FaceProps) {
  const { login, users } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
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
    const res = login(email, password);
    if (!res.ok) {
      setError("Incorrect email or password.");
      setErrKey((k) => k + 1);
      return;
    }
    const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    onDone(u?.username ?? "friend", "login");
  };
  const fill = (mail: string) => {
    setEmail(mail);
    setPassword("demo1234");
    setError(null);
    setFieldErr({});
  };

  return (
    <div className="face face-front" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />
      <Kinetic text="Welcome back." play={active || played} />
      <p className="sub in-up" style={{ ["--i" as string]: 0 } as CSSProperties}>Log in to submit slang and see where your words stand.</p>
      <form className="a-form" onSubmit={submit} noValidate>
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
          <MagneticButton disabled={busy}>Log in</MagneticButton>
        </div>
      </form>
      <div className="a-demo in-up" style={{ ["--i" as string]: 4 } as CSSProperties}>
        Trying the demo? Password is demo1234.
        <div className="a-demo-row">
          <button type="button" className="a-chip" onClick={() => fill("kyla@genzarchives.test")}>Fill as user</button>
          <button type="button" className="a-chip" onClick={() => fill("admin@genzarchives.test")}>Fill as admin</button>
        </div>
      </div>
      <p className="a-note in-up" style={{ ["--i" as string]: 5 } as CSSProperties}>
        New here? <button type="button" onClick={() => onSwitch("signup")}>Create an account</button>
      </p>
    </div>
  );
}

function SignupFace({ active, played, onDone, onSwitch, busy }: FaceProps) {
  const { signup } = useStore();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState<{ username?: string; email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const pw = checkPassword(password);
  const clear = (k: "username" | "email" | "password") => {
    if (fieldErr[k]) setFieldErr((f) => ({ ...f, [k]: undefined }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: { username?: string; email?: string; password?: string } = {};
    const name = username.trim();
    if (!name) errs.username = "Enter a username.";
    else if (name.length < 3) errs.username = "Username must be at least 3 characters.";
    if (!email.trim()) errs.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email.trim())) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Enter a password.";
    else if (!pw.ok) errs.password = `Password needs ${listJoin(pw.missing)}.`;
    setFieldErr(errs);
    const first = errs.username ? "s-username" : errs.email ? "s-email" : errs.password ? "s-password" : null;
    if (first) {
      setError(null);
      document.getElementById(first)?.focus();
      return;
    }
    const res = signup(username, email, password);
    if (!res.ok) {
      setError(res.error ?? "Something went wrong. Try again.");
      setErrKey((k) => k + 1);
      return;
    }
    onDone(name, "signup");
  };

  return (
    <div className="face face-back" {...(!active ? { inert: true } : {})}>
      <Tabs onSwitch={onSwitch} />
      <Kinetic text="Join the archive." play={active || played} />
      <p className="sub">Free account. Every word you submit is checked by an admin before it goes live.</p>
      <form className="a-form" onSubmit={submit} noValidate>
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
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clear("email");
              }}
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
        </div>
        <MagneticButton disabled={busy}>Create account</MagneticButton>
      </form>
      <p className="a-note">
        Already have an account? <button type="button" onClick={() => onSwitch("login")}>Log in</button>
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

/* ---------- the stage ---------- */
export default function AuthExperience({ initialMode }: { initialMode: Mode }) {
  const { currentUser } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [played, setPlayed] = useState<Record<Mode, boolean>>({ login: true, signup: initialMode === "signup" });
  const [done, setDone] = useState<{ name: string; kind: Mode } | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);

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

      <div className="card3d">
        <div className="flipper">
          <LoginFace active={mode === "login"} played={played.login} onDone={onDone} onSwitch={switchMode} busy={busy} />
          <SignupFace active={mode === "signup"} played={played.signup} onDone={onDone} onSwitch={switchMode} busy={busy} />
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
