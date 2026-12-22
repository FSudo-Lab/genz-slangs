"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PartOfSpeech } from "@/lib/types";
import { PARTS_OF_SPEECH } from "@/lib/utils";

const OPTIONS: { id: PartOfSpeech | null; label: string }[] = [{ id: null, label: "Not sure / skip" }, ...PARTS_OF_SPEECH];

/** GA-39: part-of-speech picker. A button with a V that flips up while the list is open. */
export default function PosSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: PartOfSpeech | null;
  onChange: (v: PartOfSpeech | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = Math.max(0, OPTIONS.findIndex((o) => o.id === value));

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const pick = (i: number) => {
    onChange(OPTIONS[i].id);
    setOpen(false);
    btn.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + OPTIONS.length) % OPTIONS.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) pick(active);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div className={`pos-select${open ? " open" : ""}`} ref={wrap}>
      <button
        ref={btn}
        type="button"
        id={id}
        className={`pos-select-btn${value ? "" : " is-empty"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
      >
        <span>{OPTIONS[selected].label}</span>
        <svg className="pos-chevron" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M2.5 5 7 9.5 11.5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
        </svg>
      </button>
      {open && (
        <ul className="pos-select-list" role="listbox" id={listId} aria-labelledby={id}>
          {OPTIONS.map((o, i) => (
            <li
              key={o.label}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === selected}
              className={i === active ? "active" : undefined}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
