"use client";

import Logo from "@/components/Logo";
import NotificationBell from "@/components/NotificationBell";
import { PageFallbackSkeleton, Sk } from "@/components/Skeletons";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/store";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, currentUser, logout: storeLogout, pending } = useStore();
  // Logging out shows a short "Logging out…" screen, then everyone lands on Home, whatever page they were on.
  const confirmLogout = () => {
    setLogoutConfirm(false);
    setUserMenuOpen(false);
    setOpen(false);
    setLoggingOut(true);
    window.setTimeout(() => {
      storeLogout();
      router.replace("/");
    }, 900);
  };
  const [open, setOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  // A clear "logged out" message on Home. It stays until the user closes it, leaves Home or logs in again.
  const [loggedOutNotice, setLoggedOutNotice] = useState(false);
  // Home is showing and the user is gone: swap the logout screen for the message.
  useEffect(() => {
    if (loggingOut && !currentUser && pathname === "/") {
      setLoggingOut(false);
      setLoggedOutNotice(true);
    }
  }, [loggingOut, currentUser, pathname]);
  useEffect(() => {
    if (loggedOutNotice && (pathname !== "/" || currentUser)) setLoggedOutNotice(false);
  }, [loggedOutNotice, pathname, currentUser]);
  const headerRef = useRef<HTMLElement | null>(null);
  const linksRef = useRef<HTMLElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [slider, setSlider] = useState({ x: 0, w: 0, o: 0 });
  // The page a link click is taking us to, until it has rendered. The highlight moves there right away
  // and a loading screen covers the old page if the new one takes a moment (first visit in dev, slow network).
  const [goingTo, setGoingTo] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      setGoingTo(url.pathname);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Arrived (or the navigation was dropped): back to normal.
  useEffect(() => setGoingTo(null), [pathname]);
  useEffect(() => {
    if (!goingTo) return;
    const timer = window.setTimeout(() => setGoingTo(null), 10000);
    return () => window.clearTimeout(timer);
  }, [goingTo]);

  const links = [
    { href: "/", label: "Home" },
    { href: "/archive", label: "Archive" },
    { href: "/leaderboard", label: "Top 10" },
    { href: "/quiz", label: "Quiz" },
    ...(currentUser
      ? [currentUser.role === "admin" ? { href: "/admin/library", label: "Word Library" } : { href: "/my-submissions", label: "My words" }]
      : []),
    ...(currentUser?.role === "admin"
      ? [
          { href: "/admin", label: "Review", badge: pending.length },
          { href: "/admin/ads", label: "Ads" },
        ]
      : []),
  ];

  const loginHref = "/login";
  const shownPath = goingTo ?? pathname;
  const isActive = (href: string) => (href === "/" ? shownPath === "/" : shownPath.startsWith(href));
  // Most specific match wins, so /admin/ads highlights "Ads" and /admin/library "Word Library" rather than "Review".
  const activeHref = links.filter((l) => isActive(l.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  // Slide the highlighter under the active link (measured once per change, no per-frame work).
  useEffect(() => {
    const measure = () => {
      const nav = linksRef.current;
      if (!nav) return;
      const el = nav.querySelector<HTMLElement>(`[data-href="${activeHref}"]`);
      if (!el) return setSlider((s) => ({ ...s, o: 0 }));
      setSlider({ x: el.offsetLeft, w: el.offsetWidth, o: 1 });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeHref, currentUser, pending.length]);

  useEffect(() => {
    setOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    const h = headerRef.current?.offsetHeight ?? 0;
    document.documentElement.style.setProperty("--nav-open-h", open && h ? `${h + 12}px` : "");
  }, [open]);

  return (
    <>
    <header className="nav" ref={headerRef}>
      {goingTo &&
        createPortal(
          <div className="route-loading" role="status" aria-live="polite" aria-label="Loading page">
            <span className="route-loading__bar" aria-hidden="true" />
            <PageFallbackSkeleton />
          </div>,
          document.body,
        )}
      <div className="nav-main">
      <div className="container">
        <div className="nav-pill">
          <Link href="/" className="brand">
            <Logo height={40} />
          </Link>

          <nav className="nav-links" aria-label="Main" ref={linksRef} style={{ ["--x" as string]: `${slider.x}px`, ["--w" as string]: `${slider.w}px`, ["--o" as string]: slider.o } as CSSProperties}>
            <span className="nav-slider" aria-hidden="true" />
            {links.map((l) => (
              <Link key={l.href} href={l.href} data-href={l.href} className={`nav-link ${l.href === activeHref ? "active" : ""}`}>
                {l.label}
                {"badge" in l && l.badge ? <span className="nav-badge">{l.badge}</span> : null}
              </Link>
            ))}
          </nav>

          <div className="nav-actions">
            {!ready ? (
              // Still checking the saved login: a placeholder instead of a "Log in" button that flips a moment later.
              <span className="sk-row" aria-hidden="true">
                <Sk w={132} h={44} />
                <Sk w={132} h={44} />
              </span>
            ) : currentUser ? (
              <>
                <div className="user-menu" ref={userMenuRef}>
                  <button
                    type="button"
                    className="user-chip user-chip-btn"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                    aria-controls="user-dropdown-menu"
                    onClick={() => setUserMenuOpen((v) => !v)}
                  >
                    <span className="avatar">{currentUser.username[0].toUpperCase()}</span>
                    <span className="user-chip-name">{currentUser.username}</span>
                    <svg
                      className="user-chip-chev"
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="square"
                      aria-hidden="true"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>

                  {userMenuOpen && (
                    <div id="user-dropdown-menu" className="user-dropdown" role="menu" aria-label="Account menu">
                      <div className="user-dropdown-head">
                        <span className="user-dropdown-role">{currentUser.role === "admin" ? "Admin" : "Member"}</span>
                        <strong className="user-dropdown-name">{currentUser.username}</strong>
                        <span className="user-dropdown-email">{currentUser.email}</span>
                      </div>
                      <Link
                        href="/account/password"
                        role="menuitem"
                        className="user-dropdown-item"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" aria-hidden="true">
                          <rect x="4" y="11" width="16" height="10" />
                          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                        Change password
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        className="user-dropdown-item danger"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setLogoutConfirm(true);
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" aria-hidden="true">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <path d="m16 17 5-5-5-5" />
                          <path d="M21 12H9" />
                        </svg>
                        Log out
                      </button>
                    </div>
                  )}
                </div>
                <Link href="/submit" className="btn btn-primary btn-sm">
                  + Add Slang
                </Link>
                <NotificationBell className="notif-desktop" />
              </>
            ) : (
              <>
                <Link href={loginHref} className="btn btn-ghost btn-sm">
                  Log in
                </Link>
                <Link href="/submit" className="btn btn-primary btn-sm">
                  + Add Slang
                </Link>
              </>
            )}
          </div>

          <NotificationBell className="notif-mobile" />

          <button className={`menu-toggle ${open ? "open" : ""}`} aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span />
            <span />
            <span />
          </button>
        </div>

        {logoutConfirm && typeof document !== "undefined" && createPortal(
          <div className="modal-overlay" onClick={() => setLogoutConfirm(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
              <h3>Log out?</h3>
              <p>You'll need to log back in to submit slang.</p>
              <div className="modal-actions">
                <button className="btn btn-ink" onClick={confirmLogout}>Yes, log out</button>
                <button className="btn btn-ghost" onClick={() => setLogoutConfirm(false)}>Stay</button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {loggingOut && typeof document !== "undefined" && createPortal(
          <div className="logout-screen" role="status" aria-live="polite">
            <div className="logout-card">
              <span className="logout-spinner" aria-hidden="true" />
              <h3>Logging out…</h3>
              <p>Taking you back to the home page.</p>
              <span className="logout-bar" aria-hidden="true"><span /></span>
            </div>
          </div>,
          document.body
        )}

        {open && <div className="nav-backdrop" onClick={() => setOpen(false)} />}

        <div className={`nav-sheet ${open ? "open" : ""}`}>
          {currentUser && (
            <div className="user-chip" style={{ border: 0, borderBottom: "1px solid var(--line)", padding: "10px 16px", background: "var(--bg)" }}>
              <span className="avatar">{currentUser.username[0].toUpperCase()}</span>
              <span>{currentUser.username}</span>
            </div>
          )}
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`nav-link ${l.href === activeHref ? "active" : ""}`}>
              {l.label}
              {"badge" in l && l.badge ? <span className="nav-badge">{l.badge}</span> : null}
            </Link>
          ))}
          <div className="sheet-actions">
            {!ready ? null : currentUser ? (
              <>
                <Link href="/submit" className="btn btn-primary btn-sm">+ Add Slang</Link>
                <Link href="/account/password" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  Change password
                </Link>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setOpen(false);
                    setLogoutConfirm(true);
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href={loginHref} className="btn btn-ghost btn-sm">Log in</Link>
                <Link href="/submit" className="btn btn-primary btn-sm">+ Add Slang</Link>
              </>
            )}
          </div>
        </div>
      </div>
      </div>
    </header>
    {loggedOutNotice && (
      <div className="logout-notice" role="status" aria-live="polite">
        <div className="container logout-notice-inner">
          <span className="logout-notice-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square">
              <path d="m5 12 5 5 9-10" />
            </svg>
          </span>
          <p>
            <strong>You have been logged out successfully.</strong> Log in again any time to add slang.
          </p>
          <button type="button" className="logout-notice-close" aria-label="Close message" onClick={() => setLoggedOutNotice(false)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      </div>
    )}
    </>
  );
}
