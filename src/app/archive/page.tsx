"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import SlangCard from "@/components/SlangCard";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { firstLetter } from "@/lib/utils";

type Sort = "az" | "views" | "newest";
const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
const SORTS: { id: Sort; label: string }[] = [
  { id: "az", label: "A to Z" },
  { id: "views", label: "Most viewed" },
  { id: "newest", label: "Newest" },
];

function ArchiveInner() {
  const router = useRouter();
  const { approved, currentUser } = useStore();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<Sort>("az");
  const [letter, setLetter] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const available = useMemo(() => new Set(approved.map((s) => firstLetter(s.word))), [approved]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of approved) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [approved]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = approved.filter((s) => {
      if (category !== "All" && s.category !== category) return false;
      if (letter && firstLetter(s.word) !== letter) return false;
      return !term || s.word.toLowerCase().includes(term) || s.meaning.toLowerCase().includes(term);
    });
    list.sort((a, b) => {
      if (sort === "views") return b.views - a.views;
      if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
      return a.word.localeCompare(b.word);
    });
    return list;
  }, [approved, q, category, sort, letter]);

  const filtered = q || category !== "All" || letter;
  const reset = () => {
    setQ("");
    setCategory("All");
    setLetter(null);
  };
  const surprise = () => {
    if (!approved.length) return;
    router.push(`/word/${approved[Math.floor(Math.random() * approved.length)].slug}`);
  };

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <h1 className="page-title">The archive</h1>
      <p className="lead" style={{ marginBottom: 28 }}>
        Search, filter, and sort. Everyone can browse. Every word here was checked by an admin.
      </p>

      <div className="toolbar">
        <div className="tb-row">
          <div className="tb-search">
            <svg className="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search words or meanings. Press / to focus" aria-label="Search" />
            {q && (
              <button className="clear" onClick={() => setQ("")} aria-label="Clear search">
                ✕
              </button>
            )}
          </div>
          <div className="seg" role="group" aria-label="Sort">
            {SORTS.map((s) => (
              <button key={s.id} className={sort === s.id ? "on" : ""} onClick={() => setSort(s.id)} aria-pressed={sort === s.id}>
                {s.label}
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={surprise}>
            Surprise me
          </button>
        </div>

        <div className="fchips" role="group" aria-label="Category">
          <button className={`fchip ${category === "All" ? "on" : ""}`} onClick={() => setCategory("All")}>
            All<small>{approved.length}</small>
          </button>
          {CATEGORIES.filter((c) => counts.get(c)).map((c) => (
            <button key={c} className={`fchip ${category === c ? "on" : ""}`} onClick={() => setCategory(c)}>
              {c}
              <small>{counts.get(c)}</small>
            </button>
          ))}
        </div>

        <div className="letters" role="group" aria-label="Filter by letter">
          {LETTERS.map((l) => (
            <button key={l} className={`letter ${letter === l ? "on" : ""}`} disabled={!available.has(l)} onClick={() => setLetter(letter === l ? null : l)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <p className="count-note">
        <span>
          <b>{results.length}</b> {results.length === 1 ? "word" : "words"}
          {filtered ? " match" : ""}
        </span>
        {filtered && (
          <button className="btn btn-line btn-sm" onClick={reset}>
            Clear filters
          </button>
        )}
      </p>

      {results.length === 0 ? (
        <div className="empty">
          <span className="big">🔍</span>
          <h2>No match{q ? ` for “${q}”` : ""}</h2>
          <p style={{ marginBottom: 20 }}>Try another spelling, or be the first to add it.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn btn-line" onClick={reset}>
              Clear filters
            </button>
            <Link href="/submit" className="btn btn-primary">
              Submit this word
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid">
          {results.map((s) => (
            <SlangCard key={s.id} slang={s} q={q} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="loading">
          <div className="spinner" />
        </div>
      }
    >
      <ArchiveInner />
    </Suspense>
  );
}
