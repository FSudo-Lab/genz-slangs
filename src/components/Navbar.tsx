"use client";

import Logo from "@/components/Logo";
import NotificationBell from "@/components/NotificationBell";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/store";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, logout: storeLogout, pending, approved } = useStore();
  const totalViews = approved.reduce((n, x) => n + x.views, 0);
  const edition = new Date().toLocaleString("en-US", { month: "short", year: "numeric" }).toUpperCase();
  // Leaving a members-only page on logout would otherwise land on a gate; go home instead.
  const confirmLogout = () => {
    setLogoutConfirm(false);
    storeLogout();
    if (pathname.startsWith("/admin") || pathname.startsWith("/my-submissions")) router.replace("/");
  };
  const [open, setOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const linksRef = useRef<HTMLElement | null>(null);
  const [slider, setSlider] = useState({ x: 0, w: 0, o: 0 });

  const links = [
    { href: "/", label: "Home" },
    { href: "/archive", label: "Archive" },
    { href: "/leaderboard", label: "Top 10" },
    ...(currentUser ? [{ href: "/my-submissions", label: "My words" }] : []),
    ...(currentUser?.role === "admin" ? [{ href: "/admin", label: "Review", badge: pending.length }] : []),
  ];

  const loginHref = pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname)}`;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const activeHref = links.find((l) => isActive(l.href))?.href;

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

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const h = headerRef.current?.offsetHeight ?? 0;
    document.documentElement.style.setProperty("--nav-open-h", open && h ? `${h + 12}px` : "");
  }, [open]);

  return (
    <header className="nav" ref={headerRef}>
      <div className="nav-strip">
        <div className="container nav-strip-in">
          <span className="metas">
            <b>Vol. IV</b>
            <span>{approved.length} entries</span>
            <span>{totalViews.toLocaleString()} views</span>
          </span>
          <span className="tagline">The cultural almanac of modern slang</span>
          <span className="edition" suppressHydrationWarning>{edition} edition</span>
        </div>
      </div>
      <div className="nav-main">
      <div className="container">
        <div className="nav-pill">
          <Link href="/" className="brand">
            <Logo height={40} />
            <span className="brand-title">
              <b>Gen Archives</b>
              <small>The living lexicon</small>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main" ref={linksRef} style={{ ["--x" as string]: `${slider.x}px`, ["--w" as string]: `${slider.w}px`, ["--o" as string]: slider.o } as CSSProperties}>
            <span className="nav-slider" aria-hidden="true" />
            {links.map((l) => (
              <Link key={l.href} href={l.href} data-href={l.href} className={`nav-link ${isActive(l.href) ? "active" : ""}`}>
                {l.label}
                {"badge" in l && l.badge ? <span className="nav-badge">{l.badge}</span> : null}
              </Link>
            ))}
          </nav>

          <div className="nav-actions">
            {currentUser ? (
              <>
                <NotificationBell className="notif-desktop" />
                <span className="user-chip">
                  <span className="avatar">{currentUser.username[0].toUpperCase()}</span>
                  {currentUser.username}
                </span>
                <Link href="/submit" className="btn btn-primary btn-sm">
                  + Add Slang
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={() => setLogoutConfirm(true)}>
                  Log out
                </button>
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

        {open && <div className="nav-backdrop" onClick={() => setOpen(false)} />}

        <div className={`nav-sheet ${open ? "open" : ""}`}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`nav-link ${isActive(l.href) ? "active" : ""}`}>
              {l.label}
              {"badge" in l && l.badge ? <span className="nav-badge">{l.badge}</span> : null}
            </Link>
          ))}
          <div className="sheet-actions">
            {currentUser ? (
              <>
                <Link href="/submit" className="btn btn-primary btn-sm">+ Add Slang</Link>
                <button className="btn btn-ghost btn-sm" onClick={() => setLogoutConfirm(true)}>Log out</button>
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
  );
}
