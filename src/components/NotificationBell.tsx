"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import type { AppNotification } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

const ICON: Record<AppNotification["type"], string> = { submitted: "•", approved: "✓", rejected: "!" };

/** Bell + dropdown that tells a registered user what happened to their submissions (GA-09). */
export default function NotificationBell({ className = "" }: { className?: string }) {
  const { currentUser, notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useStore();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Guests and admins have no submissions to hear about.
  if (!currentUser || currentUser.role === "admin") return null;

  return (
    <div className={`notif ${className}`} ref={wrapRef}>
      <button
        type="button"
        className="notif-btn"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-panel" role="region" aria-label="Notifications">
          <div className="notif-head">
            <h3>Notifications</h3>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllNotificationsRead}>
                Mark all as read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="notif-empty">Wala pang notifications. Submit a word and we&apos;ll update you here.</p>
          ) : (
            <ul className="notif-list">
              {notifications.slice(0, 20).map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.type === "approved" ? `/word/${n.slug}` : "/my-submissions"}
                    className={`notif-item ${n.read ? "" : "unread"}`}
                    onClick={() => {
                      markNotificationRead(n.id);
                      setOpen(false);
                    }}
                  >
                    <span className={`notif-ico ${n.type}`} aria-hidden="true">
                      {ICON[n.type]}
                    </span>
                    <span className="notif-body">
                      <b>{n.title}</b>
                      <span>{n.message}</span>
                      <small>{timeAgo(n.createdAt)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
