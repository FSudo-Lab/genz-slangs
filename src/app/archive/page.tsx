"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import AdSlot from "@/components/AdSlot";
import SlangCard from "@/components/SlangCard";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { firstLetter } from "@/lib/utils";

type Sort = "az" | "views" | "newest";
const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
const SORTS: { id: Sort; label: string; short: string }[] = [
  { id: "az", label: "A to Z", short: "A–Z" },
  { id: "views", label: "Most viewed", short: "Views" },
  { id: "newest", label: "Newest", short: "Newest" },
];

const FILTER_KEY = "archive-filters";
type FilterCache = { q: string; category: string; sort: Sort; letter: string | null };
function saveFilters(s: FilterCache) { try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(s)); } catch {} }
function loadFilters(): FilterCache | null { try { return JSON.parse(sessionStorage.getItem(FILTER_KEY) ?? "null"); } catch { return null; } }

function ArchiveInner() {
  const router = useRouter();
  const { approved } = useStore();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const saved = loadFilters();
  const [q, setQ] = useState(urlQ || saved?.q || "");
  const [category, setCategory] = useState(saved?.category ?? "All");
  const [sort, setSort] = useState<Sort>(saved?.sort ?? "az");
  const [letter, setLetter] = useState<string | null>(saved?.letter ?? null);
  const [showCats, setShowCats] = useState(false);
  const [showLetters, setShowLetters] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { saveFilters({ q, category, sort, letter }); }, [q, category, sort, letter]);

  useEffect(() => {
    if (window.self !== window.top) document.body.classList.add("in-iframe");
    return () => document.body.classList.remove("in-iframe");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSortOpen(false);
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
  // Letters that still have entries under the current category and search (mobile A–Z strip).
  const availableHere = useMemo(() => {
    const term = q.trim().toLowerCase();
    return new Set(
      approved
        .filter((s) => (category === "All" || s.category === category) && (!term || s.word.toLowerCase().includes(term) || s.meaning.toLowerCase().includes(term)))
        .map((s) => firstLetter(s.word)),
    );
  }, [approved, category, q]);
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
    try { sessionStorage.removeItem(FILTER_KEY); } catch {}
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

      {/* Mobile controls: search + surprise, category tabs, count / sort / A–Z bar */}
      <div className="arch-m">
        <div className="am-row">
          <div className="tb-search am-search">
            <svg className="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search words or meanings..." aria-label="Search" />
            {q && (
              <button className="clear" onClick={() => setQ("")} aria-label="Clear search">
                ✕
              </button>
            )}
          </div>
          <button className="btn btn-primary am-surprise" onClick={surprise} title="Open a random word">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
            </svg>
            Surprise
          </button>
        </div>

        <div className="am-cats" role="tablist" aria-label="Word categories">
          {["All", ...CATEGORIES.filter((c) => counts.get(c))].map((c) => (
            <button key={c} role="tab" aria-selected={category === c} className={`am-cat ${category === c ? "on" : ""}`}
              onClick={() => {
                setCategory(c);
                // Drop a letter filter that has no entries in the new category.
                if (letter && !approved.some((s) => (c === "All" || s.category === c) && firstLetter(s.word) === letter)) setLetter(null);
              }}
            >
              {c}
              <small>{c === "All" ? approved.length : counts.get(c)}</small>
            </button>
          ))}
        </div>

        <div className="am-util">
          <div className="am-count">
            <span>
              {results.length} {results.length === 1 ? "entry" : "entries"}
            </span>
            {filtered && (
              <button className="count-clear" onClick={reset}>
                Clear
              </button>
            )}
          </div>
          <div className="am-tools">
            <button className="am-btn" onClick={() => setSortOpen(true)} aria-haspopup="dialog">
              Sort: {SORTS.find((s) => s.id === sort)?.short} <span aria-hidden="true">▾</span>
            </button>
            <button className={`am-btn ${showLetters || letter ? "on" : ""}`} aria-expanded={showLetters} onClick={() => setShowLetters((v) => !v)}>
              {letter ? `A–Z: ${letter}` : "A–Z"} <span aria-hidden="true">▾</span>
            </button>
          </div>
        </div>

        {showLetters && (
          <div className="am-letters" role="group" aria-label="Filter by letter">
            <button className={`am-letter am-all ${letter === null ? "on" : ""}`} onClick={() => setLetter(null)}>
              All
            </button>
            {LETTERS.map((l) =>
              availableHere.has(l) ? (
                <button key={l} className={`am-letter ${letter === l ? "on" : ""}`} onClick={() => setLetter(letter === l ? null : l)}>
                  {l}
                </button>
              ) : (
                <span key={l} className="am-letter off" aria-hidden="true">
                  {l}
                </span>
              ),
            )}
          </div>
        )}
      </div>

      {sortOpen && (
        <div className="am-sheet" onClick={() => setSortOpen(false)}>
          <div className="am-sheet-panel" role="dialog" aria-modal="true" aria-label="Sort entries" onClick={(e) => e.stopPropagation()}>
            <div className="am-sheet-head">
              <span>Sort entries by</span>
              <button onClick={() => setSortOpen(false)}>Close ✕</button>
            </div>
            {SORTS.map((s) => (
              <button
                key={s.id}
                className={`am-sort ${sort === s.id ? "on" : ""}`}
                aria-pressed={sort === s.id}
                onClick={() => {
                  setSort(s.id);
                  setSortOpen(false);
                }}
              >
                {s.label}
                {sort === s.id && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="toolbar arch-d">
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

        <div className="tb-filter-row">
          <button
            className={`fchip ${category === "All" && !letter ? "on" : ""}`}
            onClick={() => { setCategory("All"); setLetter(null); setShowCats(false); setShowLetters(false); }}
          >
            All <small>{approved.length}</small>
          </button>
          <button
            className={`fchip fchip-toggle ${showCats || category !== "All" ? "on" : ""}`}
            onClick={() => { setShowCats((v) => !v); setShowLetters(false); }}
          >
            {category !== "All" ? category : "Category"} ▾
          </button>
          <button
            className={`fchip fchip-toggle ${showLetters || letter ? "on" : ""}`}
            onClick={() => { setShowLetters((v) => !v); setShowCats(false); }}
          >
            {letter ? `Letter: ${letter}` : "A–Z"} ▾
          </button>
        </div>

        {showCats && (
          <div className="fchips tb-expand" role="group" aria-label="Category">
            {CATEGORIES.filter((c) => counts.get(c)).map((c) => (
              <button key={c} className={`fchip ${category === c ? "on" : ""}`} onClick={() => { setCategory(c); setShowCats(false); }}>
                {c}<small>{counts.get(c)}</small>
              </button>
            ))}
          </div>
        )}

        {showLetters && (
          <div className="letters tb-expand" role="group" aria-label="Filter by letter">
            {LETTERS.map((l) => (
              <button key={l} className={`letter ${letter === l ? "on" : ""}`} disabled={!available.has(l)} onClick={() => { setLetter(letter === l ? null : l); setShowLetters(false); }}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="count-note arch-d">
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

      <div className="ad-wrap" data-ad-zone="archive:above-grid">
        <AdSlot zone="archive:above-grid" />
      </div>

      <div className="archive-body">
        <div className="archive-main">
          {results.length === 0 ? (
            <div className="empty">
              <img src="/magnifier.png" alt="" width={80} height={80} style={{ marginBottom: 8 }} />
              <h2>No match{q ? ` for "${q}"` : ""}</h2>
              <p style={{ marginBottom: 20 }}>Try another spelling, or be the first to add it.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button className="btn btn-line" onClick={reset}>
                  Clear filters
                </button>
                <Link href="/submit" className="btn btn-primary">
                  Add Slang
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid arch-grid">
              {results.map((s) => (
                <SlangCard key={s.id} slang={s} q={q} />
              ))}
            </div>
          )}

          <div className="ad-wrap" data-ad-zone="archive:below-grid">
            <AdSlot zone="archive:below-grid" />
          </div>
        </div>

        <div className="archive-sidebar" data-ad-zone="archive:sidebar">
          <AdSlot zone="archive:sidebar" />
        </div>
      </div>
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
