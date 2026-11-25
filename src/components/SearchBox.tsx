"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useStore } from "@/lib/store";

/** Search with live suggestions. Arrow keys + Enter, "/" focuses from anywhere, Esc closes. */
export default function SearchBox() {
  const router = useRouter();
  const { approved } = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(-1);
  const wrap = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const starts = approved.filter((s) => s.word.toLowerCase().startsWith(t));
    const rest = approved.filter((s) => !s.word.toLowerCase().startsWith(t) && (s.word.toLowerCase().includes(t) || s.meaning.toLowerCase().includes(t)));
    return [...starts, ...rest].slice(0, 6);
  }, [q, approved]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const go = (e?: FormEvent) => {
    e?.preventDefault();
    setOpen(false);
    if (idx >= 0 && suggestions[idx]) return router.push(`/word/${suggestions[idx].slug}`);
    router.push(q.trim() ? `/archive?q=${encodeURIComponent(q.trim())}` : "/archive");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setIdx((i) => (i + 1) % Math.max(suggestions.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setIdx(-1);
    }
  };

  return (
    <div className="sbox" ref={wrap}>
      <form onSubmit={go} role="search">
        <svg className="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setIdx(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Look up a word, like “rizz”"
          aria-label="Search the archive"
          aria-expanded={open && suggestions.length > 0}
          aria-controls="sbox-list"
          role="combobox"
          aria-autocomplete="list"
          autoComplete="off"
        />
        {!q && <kbd>/</kbd>}
        <button className="btn btn-ink btn-sm" type="submit">
          Search
        </button>
      </form>
      {open && suggestions.length > 0 && (
        <ul className="sbox-list" id="sbox-list" role="listbox">
          {suggestions.map((s, i) => (
            <li key={s.id} role="presentation">
              <button type="button" role="option" aria-selected={i === idx} onMouseEnter={() => setIdx(i)} onClick={() => router.push(`/word/${s.slug}`)}>
                <span className="w">{s.word}</span>
                <span className="m">{s.meaning}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
