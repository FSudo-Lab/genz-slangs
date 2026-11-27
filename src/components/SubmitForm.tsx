"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES, type Result, type SubmitInput } from "@/lib/types";
import { slugify } from "@/lib/utils";

const EMPTY: SubmitInput = { word: "", meaning: "", example: "", origin: "", category: "Vibes" };

/** Submission form with live duplicate check and counters. Reports every change via onChange (for the live preview). */
export default function SubmitForm({
  initial,
  ignoreId,
  submitLabel = "Submit for review",
  onSubmit,
  onCancel,
  onChange,
}: {
  initial?: SubmitInput;
  ignoreId?: string;
  submitLabel?: string;
  onSubmit: (input: SubmitInput) => Result;
  onCancel?: () => void;
  onChange?: (v: SubmitInput) => void;
}) {
  const { slangs } = useStore();
  const [values, setValues] = useState<SubmitInput>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => onChange?.(values), [values]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setConfirming(true);
  };

  const handleConfirm = () => {
    setConfirming(false);
    const res = onSubmit(values);
    if (!res.ok) {
      setError(res.error ?? "Something went wrong. Try again.");
      setErrKey((k) => k + 1);
    } else {
      setError(null);
      if (!initial) setValues(EMPTY);
    }
  };

  const confirmModal = confirming && typeof document !== "undefined"
    ? createPortal(
        <div className="modal-overlay" onClick={() => setConfirming(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Submit for review?</h3>
            <p>Your word will be checked by an admin before it goes live. Make sure everything looks good.</p>
            <div className="modal-actions">
              <button className="btn btn-ink" onClick={handleConfirm}>Yes, submit</button>
              <button className="btn btn-ghost" onClick={() => setConfirming(false)}>Go back</button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
    {confirmModal}
    <form className="form" onSubmit={handleSubmit} noValidate>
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
        <label htmlFor="origin">Where is it from? (optional, helps approval)</label>
        <input id="origin" value={values.origin} maxLength={160} placeholder="TikTok, gaming, Pinoy Twitter, a song…" onChange={(e) => set("origin", e.target.value)} />
      </div>

      <div className="field">
        <span className="lbl" id="cat-lbl">
          Category
        </span>
        <div className="cats" role="radiogroup" aria-labelledby="cat-lbl">
          {CATEGORIES.map((c) => (
            <label key={c} className="cat">
              <input type="radio" name="category" value={c} checked={values.category === c} onChange={() => set("category", c)} />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn btn-ink" type="submit" disabled={!!dup}>
          {submitLabel}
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
