"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import type { Category, Result, Slang, SubmitInput } from "@/lib/types";
import { PRONUNCIATION_MAX, slugify } from "@/lib/utils";
import PosSelect from "@/components/PosSelect";
import BusyLabel from "@/components/BusyLabel";

const EMPTY: SubmitInput = { word: "", meaning: "", example: "", origin: "", category: "", partOfSpeech: null, pronunciation: "", relatedIds: [] };
const MAX_RELATED = 5;
const DEFAULT_VISIBLE_CATS = 5;

/** Submission form with live duplicate check, related-word links, and counters. Reports every change via onChange (for the live preview). */
export default function SubmitForm({
  initial,
  ignoreId,
  submitLabel,
  directPublish = false,
  confirmTitle,
  confirmText,
  confirmLabel,
  onSubmit,
  onCancel,
  onChange,
}: {
  initial?: SubmitInput;
  ignoreId?: string;
  submitLabel?: string;
  directPublish?: boolean;
  confirmTitle?: string;
  confirmText?: string;
  confirmLabel?: string;
  onSubmit: (input: SubmitInput) => Result | Promise<Result>;
  onCancel?: () => void;
  onChange?: (v: SubmitInput) => void;
}) {
  const buttonLabel = submitLabel ?? (directPublish ? "Submit" : "Submit for review");
  const modalTitle = confirmTitle ?? (directPublish ? "Submit and publish?" : "Submit for review?");
  const modalText =
    confirmText ??
    (directPublish
      ? "Your word will go live in the archive right away. Make sure everything looks good."
      : "Your word will be checked by an admin before it goes live. Make sure everything looks good.");
  const modalLabel = confirmLabel ?? (directPublish ? "Yes, publish" : "Yes, submit");
  const { slangs, approved, categories } = useStore();
  const blank = (): SubmitInput => ({ ...EMPTY, category: categories[0] ?? "" });
  const [values, setValues] = useState<SubmitInput>(() => ({
    ...(initial ?? blank()),
    relatedIds: initial?.relatedIds ?? [],
  }));

  // If the chosen category was renamed or removed by an admin, fall back to the first one.
  useEffect(() => {
    if (categories.length && !categories.includes(values.category)) setValues((p) => ({ ...p, category: categories[0] }));
  }, [categories, values.category]);
  const [relQuery, setRelQuery] = useState("");
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catQuery, setCatQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [confirming, setConfirming] = useState(false);
  // The confirm dialog stays open with a spinner until the server answers.
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const catSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => onChange?.(values), [values]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!catModalOpen) return;
    catSearchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCatModalOpen(false);
        setCatQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [catModalOpen]);

  // Dynamic categories from the store (GA-16), arranged alphabetically (A–Z).
  const allCategories = useMemo(
    () => Array.from(new Set(categories)).sort((a, b) => a.localeCompare(b)),
    [categories],
  );

  // Show a limited A–Z slice by default, always keeping the active selected category visible on the form.
  const visibleCategories = useMemo(() => {
    if (allCategories.length <= DEFAULT_VISIBLE_CATS) return allCategories;
    const base = allCategories.slice(0, DEFAULT_VISIBLE_CATS);
    if (!values.category || base.includes(values.category)) return base;
    return [...allCategories.slice(0, DEFAULT_VISIBLE_CATS - 1), values.category].sort((a, b) => a.localeCompare(b));
  }, [allCategories, values.category]);

  const hasMoreCategories = allCategories.length > visibleCategories.length;

  const filteredModalCategories = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    if (!q) return allCategories;
    return allCategories.filter((c) => c.toLowerCase().includes(q));
  }, [allCategories, catQuery]);

  const closeCatModal = () => {
    setCatModalOpen(false);
    setCatQuery("");
  };

  const selectCategory = (c: Category) => {
    set("category", c);
    closeCatModal();
  };

  const set = <K extends keyof SubmitInput>(key: K, v: SubmitInput[K]) => setValues((p) => ({ ...p, [key]: v }));

  const dup = useMemo(() => {
    const slug = slugify(values.word);
    if (!slug) return null;
    return slangs.find((s) => s.slug === slug && s.id !== ignoreId && (s.status === "approved" || s.status === "pending")) ?? null;
  }, [values.word, slangs, ignoreId]);

  const wordHint = dup
    ? { cls: "bad", text: dup.status === "approved" ? "That word is already in the archive." : "That word is already waiting for review." }
    : values.word.trim().length >= 2
      ? { cls: "good", text: "Nobody has submitted this yet." }
      : { cls: "", text: "The word or phrase, as people write it." };

  const chosenIds = useMemo(() => values.relatedIds ?? [], [values.relatedIds]);
  const chosenSlangs = useMemo(
    () => chosenIds.map((id) => approved.find((s) => s.id === id)).filter((s): s is Slang => Boolean(s)),
    [chosenIds, approved],
  );
  const relOptions = useMemo(() => {
    const q = relQuery.trim().toLowerCase();
    if (!q || chosenIds.length >= MAX_RELATED) return [];
    const chosenSet = new Set(chosenIds);
    return approved
      .filter(
        (s) =>
          s.id !== ignoreId &&
          !chosenSet.has(s.id) &&
          (s.word.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)),
      )
      .sort((a, b) => a.word.localeCompare(b.word))
      .slice(0, 6);
  }, [relQuery, approved, chosenIds, ignoreId]);

  const addRelated = (id: string) => {
    if (chosenIds.length >= MAX_RELATED || chosenIds.includes(id)) return;
    set("relatedIds", [...chosenIds, id]);
    setRelQuery("");
  };

  const removeRelated = (id: string) => {
    set("relatedIds", chosenIds.filter((x) => x !== id));
  };

  const fail = (msg: string) => {
    setError(msg);
    setErrKey((k) => k + 1);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const word = values.word.trim();
    if (word.length < 2) return fail("Word must be at least 2 characters.");
    if (word.length > 40) return fail("Word is too long (max 40).");
    if (!slugify(word)) return fail("Word must contain letters or numbers.");
    if (dup) {
      return fail(dup.status === "approved" ? "That word is already in the archive." : "That word is already waiting for review.");
    }
    if (values.meaning.trim().length < 10) return fail("Meaning needs at least 10 characters.");
    if (values.example.trim().length < 5) return fail("Add an example sentence (at least 5 characters).");
    setError(null);
    setConfirming(true);
  };

  const handleConfirm = () => {
    if (saving) return;
    setSaving(true);
    void Promise.resolve(onSubmit(values))
      .then((res) => {
        if (!res.ok) {
          fail(res.error ?? "Something went wrong. Try again.");
        } else {
          setError(null);
          if (!initial) {
            setValues(blank());
            setRelQuery("");
          }
        }
      })
      .finally(() => {
        setSaving(false);
        setConfirming(false);
      });
  };

  const confirmModal = confirming && typeof document !== "undefined"
    ? createPortal(
        <div className="modal-overlay" onClick={() => { if (!saving) setConfirming(false); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{modalTitle}</h3>
            <p>{modalText}</p>
            <div className="modal-actions">
              <button className="btn btn-ink" onClick={handleConfirm} disabled={saving} aria-busy={saving}>
                <BusyLabel busy={saving} text="Saving…">{modalLabel}</BusyLabel>
              </button>
              <button className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={saving}>Go back</button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  const catModal = catModalOpen && typeof document !== "undefined"
    ? createPortal(
        <div className="modal-overlay" onClick={closeCatModal}>
          <div
            className="modal cat-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cat-modal-title"
          >
            <div className="cat-modal-head">
              <h3 id="cat-modal-title">Select a category</h3>
              <button type="button" className="cat-modal-close" onClick={closeCatModal} aria-label="Close categories">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="cat-modal-search">
              <svg className="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={catSearchRef}
                type="search"
                value={catQuery}
                onChange={(e) => setCatQuery(e.target.value)}
                placeholder="Search categories..."
                aria-label="Search categories"
              />
              {catQuery && (
                <button type="button" className="cat-modal-clear" onClick={() => setCatQuery("")} aria-label="Clear search">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              )}
            </div>

            {filteredModalCategories.length > 0 ? (
              <ul className="cat-modal-list" role="listbox" aria-label="Available categories">
                {filteredModalCategories.map((c) => {
                  const selected = values.category === c;
                  return (
                    <li key={c}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`cat-modal-opt ${selected ? "on" : ""}`}
                        onClick={() => selectCategory(c)}
                      >
                        <span>{c}</span>
                        {selected && (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden="true">
                            <path d="m5 12 5 5L19 7" />
                          </svg>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="cat-modal-empty">No categories match &ldquo;{catQuery.trim()}&rdquo;.</p>
            )}

            <div className="cat-modal-foot">
              <span>{allCategories.length} categories · A–Z</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeCatModal}>
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
    {confirmModal}
    {catModal}
    <form ref={formRef} className="form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="form-error" key={errKey} role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor="word">Word or phrase</label>
        <input id="word" value={values.word} maxLength={40} placeholder="rizz" onChange={(e) => set("word", e.target.value)} />
        <div className={`hint ${wordHint.cls}`}>
          <span>{wordHint.text}</span>
          <span>{values.word.length}/40</span>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="part-of-speech">Part of speech (optional)</label>
          <PosSelect id="part-of-speech" value={values.partOfSpeech ?? null} onChange={(v) => set("partOfSpeech", v)} />
        </div>
        <div className="field">
          <label htmlFor="pronunciation">Pronunciation (optional)</label>
          <input
            id="pronunciation"
            value={values.pronunciation ?? ""}
            maxLength={PRONUNCIATION_MAX}
            placeholder="RIZ, or MAYN KAIR-ik-ter"
            onChange={(e) => set("pronunciation", e.target.value)}
          />
          <div className="hint">
            <span>How it sounds. Caps for the stressed part.</span>
            <span>{(values.pronunciation ?? "").length}/{PRONUNCIATION_MAX}</span>
          </div>
        </div>
      </div>

      <div className="field">
        <label htmlFor="meaning">What does it mean?</label>
        <textarea id="meaning" value={values.meaning} maxLength={280} placeholder="Explain it the way you would to a friend who has never heard it." onChange={(e) => set("meaning", e.target.value)} />
        <div className="hint">
          <span>At least 10 characters</span>
          <span>{values.meaning.length}/280</span>
        </div>
      </div>

      <div className="field">
        <label htmlFor="example">Example sentence</label>
        <input id="example" value={values.example} maxLength={160} placeholder="Use it the way people actually would" onChange={(e) => set("example", e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="origin">
          {directPublish ? "Where is it from? (optional)" : "Where is it from? (optional, helps approval)"}
        </label>
        <input id="origin" value={values.origin} maxLength={160} placeholder="TikTok, gaming, Pinoy Twitter, a song…" onChange={(e) => set("origin", e.target.value)} />
      </div>

      <div className="field">
        <div className="cat-label-row">
          <span className="lbl" id="cat-lbl">
            Category
          </span>
          <span className="cat-selected-note" aria-live="polite">
            Selected: <b>{values.category}</b>
          </span>
        </div>
        <div className="cats" role="radiogroup" aria-labelledby="cat-lbl">
          {visibleCategories.map((c) => (
            <label key={c} className="cat">
              <input type="radio" name="category" value={c} checked={values.category === c} onChange={() => set("category", c)} />
              <span>{c}</span>
            </label>
          ))}
          {hasMoreCategories && (
            <button
              type="button"
              className="cat-more"
              onClick={() => setCatModalOpen(true)}
              aria-haspopup="dialog"
            >
              Show More
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor="related-search">Connect to other slang words (optional)</label>
        {chosenSlangs.length > 0 && (
          <ul className="rel-chosen" aria-label="Connected slang words">
            {chosenSlangs.map((s) => (
              <li key={s.id}>
                <span>{s.word}</span>
                <button type="button" onClick={() => removeRelated(s.id)} aria-label={`Remove ${s.word}`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          id="related-search"
          className="rel-search"
          value={relQuery}
          disabled={chosenIds.length >= MAX_RELATED}
          placeholder={chosenIds.length >= MAX_RELATED ? "Up to 5 connected words reached" : "Search approved words to connect, e.g. rizz, aura…"}
          onChange={(e) => setRelQuery(e.target.value)}
        />
        {relQuery.trim() && chosenIds.length < MAX_RELATED && (
          relOptions.length > 0 ? (
            <ul className="rel-options" role="listbox" aria-label="Matching approved words">
              {relOptions.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => addRelated(s.id)}>
                    <b>{s.word}</b>
                    <span>{s.category}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="hint">
              <span>No matching approved words found.</span>
            </div>
          )
        )}
        <div className="hint">
          <span>Link synonyms, related vibes, or sister slang.</span>
          <span>{chosenIds.length}/{MAX_RELATED}</span>
        </div>
      </div>

      <div className="form-actions">
        <button className="btn btn-ink" type="submit" disabled={!!dup || saving}>
          {buttonLabel}
        </button>
        {onCancel && (
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
    </>
  );
}
