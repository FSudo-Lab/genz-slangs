"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

const NEXT_STORAGE_KEY = "gen-archives:oauth-next";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login") || raw.startsWith("/signup")) {
    return "/archive";
  }
  return raw;
}

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const { completeGoogleSupabase } = useStore();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const oauthError = hashParams.get("error_description") ?? queryParams.get("error_description") ?? hashParams.get("error") ?? queryParams.get("error");
    const accessToken = hashParams.get("access_token");

    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }

    if (oauthError) {
      setError(oauthError);
      return;
    }

    if (!accessToken) {
      setError("Missing Google sign-in token. Please try signing in again.");
      return;
    }

    let next = "/archive";
    try {
      next = safeNext(sessionStorage.getItem(NEXT_STORAGE_KEY));
      sessionStorage.removeItem(NEXT_STORAGE_KEY);
    } catch {
      /* storage blocked */
    }

    void (async () => {
      const res = await completeGoogleSupabase(accessToken);
      if (!active) return;
      if (!res.ok) {
        setError(res.error ?? "Could not complete Google sign-in. Try again.");
        return;
      }
      router.replace(next);
    })();

    return () => {
      active = false;
    };
  }, [completeGoogleSupabase, router]);

  return (
    <div className="container section" style={{ paddingTop: 48 }}>
      <div className="gate-card">
        {error ? (
          <>
            <h1 className="gate-title">Google sign-in didn&apos;t finish</h1>
            <p className="gate-sub">{error}</p>
            <Link href="/login" className="btn btn-primary">
              Back to log in
            </Link>
          </>
        ) : (
          <>
            <h1 className="gate-title">Signing you in…</h1>
            <p className="gate-sub">Finishing your Google sign-in and taking you to Gen Archives.</p>
          </>
        )}
      </div>
    </div>
  );
}
