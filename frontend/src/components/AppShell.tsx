"use client";

import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { useStore } from "@/lib/store";

/**
 * Holds the whole page until the store has loaded and checked the saved login.
 * Without it, a hard refresh briefly showed a guest version of the page ("Log in",
 * no admin links, "0 words") before switching to the real one.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { ready } = useStore();
  if (!ready) {
    return (
      <div className="boot" role="status" aria-label="Loading Gen Archives">
        <div className="spinner" />
      </div>
    );
  }
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
    </>
  );
}
