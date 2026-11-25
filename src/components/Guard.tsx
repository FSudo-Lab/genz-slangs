"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";

/** Client-side route guard for the MVP. Real app: enforce on the API (FastAPI) too — never trust the client. */
export default function Guard({ role, children }: { role?: Role; children: ReactNode }) {
  const { ready, currentUser } = useStore();
  const pathname = usePathname();
  const next = encodeURIComponent(pathname);

  if (!ready)
    return (
      <div className="loading">
        <div className="spinner" />
      </div>
    );

  if (!currentUser)
    return (
      <div className="container section">
        <div className="empty">
          <span className="big">🔒</span>
          <h2>Log in to submit</h2>
          <p style={{ marginBottom: 22 }}>Browsing is open to everyone. You only need an account when you submit a word. We&apos;ll bring you right back here.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href={`/login?next=${next}`} className="btn btn-primary">Log in</Link>
            <Link href={`/signup?next=${next}`} className="btn btn-line">Create an account</Link>
            <Link href="/archive" className="btn btn-line">Keep browsing</Link>
          </div>
        </div>
      </div>
    );

  if (role && currentUser.role !== role)
    return (
      <div className="container section">
        <div className="empty">
          <span className="big">⛔</span>
          <h2>Admins only</h2>
          <p style={{ marginBottom: 22 }}>Your account doesn&apos;t have access to this page.</p>
          <Link href="/archive" className="btn btn-primary">Back to the archive</Link>
        </div>
      </div>
    );

  return <>{children}</>;
}
