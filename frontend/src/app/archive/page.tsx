"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import AdSlot from "@/components/AdSlot";
import { ArchiveCardsSkeleton, ArchivePageSkeleton, Sk } from "@/components/Skeletons";
import SlangCard from "@/components/SlangCard";
import { useStore } from "@/lib/store";
import { firstLetter } from "@/lib/utils";

type Sort = "az" | "views" | "newest";
const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
const SORTS: { id: Sort; label: string; short: string }[] = [
  { id: "az", label: "A to Z", short: "A–Z" },
  { id: "views", label: "Most viewed", short: "Views" },
  { id: "newest", label: "Newest", short: "Newest" },
];

const FILTER_KEY = "archive-filters";
const PER_PAGE = 12; // divides evenly into the 2- and 3-column grids

/** Page buttons to show: all of them when few, otherwise 1 … around current … last. */
function pageList(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "gap")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(total - 1, page + 1);
  if (from > 2) out.push("gap");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < total - 1) out.push("gap");
  out.push(total);
  return out;
}
type FilterCache = { q: string; category: string; sort: Sort; letter: string | null; page?: number };
function saveFilters(s: FilterCache) { try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(s)); } catch {} }
function loadFilters(): FilterCache | null { try { return JSON.parse(sessionStorage.getItem(FILTER_KEY) ?? "null"); } catch { return null; } }

function ArchiveInner() {
  const router = useRouter();
  const { approved, categories, ready } = useStore();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const saved = loadFilters();
  const [q, setQ] = useState(urlQ || saved?.q || "");
  const [category, setCategory] = useState(saved?.category ?? "All");
  const [sort, setSort] = useState<Sort>(saved?.sort ?? "az");
  const [letter, setLetter] = useState<string | null>(saved?.letter ?? null);
  const [page, setPage] = useState<number>(saved?.page && saved.page > 0 ? saved.page : 1);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const archiveBodyRef = useRef<HTMLDivElement | null>(null);
  const [showCats, setShowCats] = useState(false);
  const [showLetters, setShowLetters] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [gridCols, setGridCols] = useState<2 | 3>(2);
  const [draggingCats, setDraggingCats] = useState(false);
  const [draggingLetters, setDraggingLetters] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const catsRef = useRef<HTMLDivElement | null>(null);
  const lettersRef = useRef<HTMLDivElement | null>(null);
  const sortWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ down: false, startX: 0, scrollLeft: 0, moved: false });
  const letterDragRef = useRef({ down: false, startX: 0, scrollLeft: 0, moved: false });

  useEffect(() => { saveFilters({ q, category, sort, letter, page }); }, [q, category, sort, letter, page]);

  // Any change to search, category, letter or sort starts again from page 1.
  // (Skips the first run so a page restored from this session is kept.)
  const filterKey = `${q}|${category}|${sort}|${letter ?? ""}`;
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    setPage(1);
  }, [filterKey]);
  // A saved filter may point at a category an admin has since renamed or removed.
  useEffect(() => {
    if (ready && category !== "All" && !categories.includes(category)) setCategory("All");
  }, [ready, categories, category]);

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

  useEffect(() => {
    if (!sortOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [sortOpen]);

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

  // Filters and sorting run on the whole list first; pages just slice the result.
  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const pageResults = results.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  // The side ad sticks below the sticky search/filter bar. Its height changes (filter rows open and close),
  // so it is measured and passed to the CSS as --arch-bar-h.
  useEffect(() => {
    const bar = toolbarRef.current;
    const body = archiveBodyRef.current;
    if (!bar || !body) return;
    const sync = () => body.style.setProperty("--arch-bar-h", `${bar.offsetHeight}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const goTo = (p: number) => {
    const next = Math.min(Math.max(1, p), totalPages);
    if (next === current) return;
    setPage(next);
    const target = resultsTopRef.current;
    if (!target) return;
    // Land just below the sticky search/filter bar (desktop .arch-d or mobile .arch-m), not under it.
    const bar = [...document.querySelectorAll<HTMLElement>(".toolbar.arch-d, .arch-m")].find((el) => el.offsetParent !== null);
    const nav = document.querySelector<HTMLElement>(".nav");
    const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    const barStyle = bar ? getComputedStyle(bar) : null;
    const barBottom =
      bar && barStyle?.position === "sticky" ? (parseFloat(barStyle.top) || navBottom) + bar.offsetHeight : navBottom;
    const y = target.getBoundingClientRect().top + window.scrollY - barBottom - 12;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
  };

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

        <div
          ref={catsRef}
          className={`am-cats ${draggingCats ? "dragging" : ""}`}
          role="tablist"
          aria-label="Word categories"
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || !catsRef.current) return;
            dragRef.current = { down: true, startX: e.clientX, scrollLeft: catsRef.current.scrollLeft, moved: false };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.down || !catsRef.current) return;
            const dx = e.clientX - dragRef.current.startX;
            if (Math.abs(dx) > 4) {
              dragRef.current.moved = true;
              if (!draggingCats) setDraggingCats(true);
              catsRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
            }
          }}
          onPointerUp={() => {
            dragRef.current.down = false;
            setDraggingCats(false);
          }}
          onPointerCancel={() => {
            dragRef.current.down = false;
            setDraggingCats(false);
          }}
          onPointerLeave={() => {
            dragRef.current.down = false;
            setDraggingCats(false);
          }}
          onClickCapture={(e) => {
            if (dragRef.current.moved) {
              e.preventDefault();
              e.stopPropagation();
              dragRef.current.moved = false;
            }
          }}
        >
          {["All", ...categories.filter((c) => counts.get(c))].map((c) => (
            <button key={c} role="tab" aria-selected={category === c} className={`am-cat ${category === c ? "on" : ""}`}
              onClick={() => {
                setCategory(c);
                // Drop a letter filter that has no entries in the new category.
                if (letter && !approved.some((s) => (c === "All" || s.category === c) && firstLetter(s.word) === letter)) setLetter(null);
              }}
            >
              {c}
              {ready && <small>{c === "All" ? approved.length : counts.get(c)}</small>}
            </button>
          ))}
        </div>

        <div className="am-util">
          <div className="am-count">
            <span>
              {ready ? `${results.length} ${results.length === 1 ? "entry" : "entries"}` : <Sk w={74} h={12} className="sk-inline" />}
            </span>
            {filtered && (
              <button className="count-clear" onClick={reset}>
                Clear
              </button>
            )}
          </div>
          <div className="am-tools">
            <div className="am-sort-wrap" ref={sortWrapRef}>
              <button
                className={`am-btn ${sortOpen ? "on" : ""}`}
                onClick={() => { setSortOpen((v) => !v); setShowLetters(false); }}
                aria-haspopup="menu"
                aria-expanded={sortOpen}
              >
                Sort: {SORTS.find((s) => s.id === sort)?.short} <span aria-hidden="true">▾</span>
              </button>
              {sortOpen && (
                <div className="am-sort-menu" role="menu" aria-label="Sort entries">
                  {SORTS.map((s) => (
                    <button
                      key={s.id}
                      role="menuitemradio"
                      aria-checked={sort === s.id}
                      className={`am-sort-opt ${sort === s.id ? "on" : ""}`}
                      onClick={() => {
                        setSort(s.id);
                        setSortOpen(false);
                      }}
                    >
                      <span>{s.label}</span>
                      {sort === s.id && <span aria-hidden="true">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className={`am-btn ${showLetters || letter ? "on" : ""}`}
              aria-expanded={showLetters}
              onClick={() => { setShowLetters((v) => !v); setSortOpen(false); }}
            >
              {letter ? `A–Z: ${letter}` : "A–Z"} <span aria-hidden="true">▾</span>
            </button>
          </div>
        </div>

        {showLetters && (
          <div
            ref={lettersRef}
            className={`am-letters ${draggingLetters ? "dragging" : ""}`}
            role="group"
            aria-label="Filter by letter"
            onPointerDown={(e) => {
              if (e.pointerType !== "mouse" || !lettersRef.current) return;
              letterDragRef.current = { down: true, startX: e.clientX, scrollLeft: lettersRef.current.scrollLeft, moved: false };
            }}
            onPointerMove={(e) => {
              if (!letterDragRef.current.down || !lettersRef.current) return;
              const dx = e.clientX - letterDragRef.current.startX;
              if (Math.abs(dx) > 4) {
                letterDragRef.current.moved = true;
                if (!draggingLetters) setDraggingLetters(true);
                lettersRef.current.scrollLeft = letterDragRef.current.scrollLeft - dx;
              }
            }}
            onPointerUp={() => {
              letterDragRef.current.down = false;
              setDraggingLetters(false);
            }}
            onPointerCancel={() => {
              letterDragRef.current.down = false;
              setDraggingLetters(false);
            }}
            onPointerLeave={() => {
              letterDragRef.current.down = false;
              setDraggingLetters(false);
            }}
            onClickCapture={(e) => {
              if (letterDragRef.current.moved) {
                e.preventDefault();
                e.stopPropagation();
                letterDragRef.current.moved = false;
              }
            }}
          >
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

      <div className="toolbar arch-d" ref={toolbarRef}>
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
            All {ready && <small>{approved.length}</small>}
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
            {categories.filter((c) => counts.get(c)).map((c) => (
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

      <div className="count-note arch-d">
        <span className="count-text">
          {ready ? (
            <>
              <b>{results.length}</b> {results.length === 1 ? "word" : "words"}
              {filtered ? " match" : ""}
              {filtered && (
                <button className="count-clear" onClick={reset}>
                  Clear filters
                </button>
              )}
            </>
          ) : (
            <Sk w={86} h={13} className="sk-inline" />
          )}
        </span>
        <div className="grid-toggle" role="group" aria-label="Grid columns">
          <span className="grid-toggle-lbl">Grid:</span>
          <div className="grid-toggle-btns">
            <button
              type="button"
              className={gridCols === 2 ? "on" : ""}
              aria-pressed={gridCols === 2}
              onClick={() => setGridCols(2)}
            >
              2 col
            </button>
            <button
              type="button"
              className={gridCols === 3 ? "on" : ""}
              aria-pressed={gridCols === 3}
              onClick={() => setGridCols(3)}
            >
              3 col
            </button>
          </div>
        </div>
      </div>

      <div className="ad-wrap" data-ad-zone="archive:above-grid">
        <AdSlot zone="archive:above-grid" />
      </div>

      <div className="archive-body" ref={archiveBodyRef}>
        <div className="archive-main" ref={resultsTopRef}>
          {!ready ? (
            <ArchiveCardsSkeleton cols={gridCols} count={6} />
          ) : results.length === 0 ? (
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
            <div className={`dict-grid ${gridCols === 3 ? "cols-3" : ""}`}>
              {pageResults.map((s) => (
                <SlangCard key={s.id} slang={s} q={q} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <nav className="lib-pager arch-pager" aria-label="Archive pages">
              <span className="lib-pager-info">
                {(current - 1) * PER_PAGE + 1}–{Math.min(current * PER_PAGE, results.length)} of {results.length} words
              </span>
              <div className="lib-pager-btns">
                <button className="lib-pager-btn" onClick={() => goTo(current - 1)} disabled={current === 1} aria-label="Previous page">‹ Prev</button>
                {pageList(current, totalPages).map((p, i) =>
                  p === "gap" ? (
                    <span key={`gap-${i}`} className="arch-pager-gap" aria-hidden="true">…</span>
                  ) : (
                    <button
                      key={p}
                      className={`lib-pager-btn${p === current ? " on" : ""}`}
                      onClick={() => goTo(p)}
                      aria-current={p === current ? "page" : undefined}
                      aria-label={`Page ${p}`}
                    >
                      {p}
                    </button>
                  ),
                )}
                <button className="lib-pager-btn" onClick={() => goTo(current + 1)} disabled={current === totalPages} aria-label="Next page">Next ›</button>
              </div>
            </nav>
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
    <Suspense fallback={<ArchivePageSkeleton />}>
      <ArchiveInner />
    </Suspense>
  );
}
