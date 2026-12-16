"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageFallbackSkeleton } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";

/** Client-side route guard for the MVP. Real app: enforce on the API (FastAPI) too — never trust the client. */
export default function Guard({
  role,
  fallback,
  children,
}: {
  role?: Role;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { ready, currentUser } = useStore();
  const pathname = usePathname();
  const next = encodeURIComponent(pathname);

  if (!ready) return <>{fallback ?? <PageFallbackSkeleton />}</>;

  if (!currentUser)
    return (
      <div className="container section">
        <div className="gate-card">
          <h2 className="gate-title">Log in to submit</h2>
          <p className="gate-sub">Browsing is open to everyone. You only need an account when you submit a word. We&apos;ll bring you right back here.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href={`/login?next=${next}`} className="btn btn-primary">Log in</Link>
            <Link href={`/signup?next=${next}`} className="btn btn-ghost">Create an account</Link>
            <Link href="/archive" className="btn btn-ghost">Keep browsing</Link>
          </div>
        </div>
      </div>
    );

  if (role && currentUser.role !== role)
    return (
      <div className="container section">
        <div className="empty">
          <svg className="empty-ico" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <h2>Admins only</h2>
          <p style={{ marginBottom: 22 }}>Your account doesn&apos;t have access to this page.</p>
          <Link href="/archive" className="btn btn-primary">Back to the archive</Link>
        </div>
      </div>
    );

  return <>{children}</>;
}
