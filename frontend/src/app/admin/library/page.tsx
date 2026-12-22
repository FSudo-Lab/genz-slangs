"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Guard from "@/components/Guard";
import SearchBar from "@/components/SearchBar";
import { WordLibrarySkeleton } from "@/components/Skeletons";
import SubmitForm from "@/components/SubmitForm";
import BusyLabel from "@/components/BusyLabel";
import { useStore } from "@/lib/store";
import { CATEGORY_MAX, CATEGORY_MIN, checkCategoryName } from "@/lib/categories";
import { formatNumber, timeAgo, toSubmitInput } from "@/lib/utils";
import WordSay from "@/components/WordSay";

type Tab = "words" | "categories";

const CATS_PER_PAGE = 10;

function Content() {
  const { approved, slangs, categories, getUser, updateSlang, deleteSlang, addCategory, renameCategory, removeCategory } = useStore();
  const [tab, setTab] = useState<Tab>("words");

  // ---- words ----
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  // The category filter shows one row; extra chips wrap to rows that stay hidden until "+" is clicked.
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const [chipsOverflow, setChipsOverflow] = useState(false);
  const [chipsOpen, setChipsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const activeCat = cat === "All" || categories.includes(cat) ? cat : "All";
  const term = q.trim().toLowerCase();
  const words = useMemo(
    () =>
      approved
        .filter((s) => activeCat === "All" || s.category === activeCat)
        .filter(
          (s) =>
            !term ||
            s.word.toLowerCase().includes(term) ||
            s.meaning.toLowerCase().includes(term) ||
            s.example.toLowerCase().includes(term) ||
            (getUser(s.authorId)?.username.toLowerCase().includes(term) ?? false),
        )
        .sort((a, b) => a.word.localeCompare(b.word)),
    [approved, activeCat, term, getUser],
  );
  const editing = approved.find((s) => s.id === editingId);
  const deleting = approved.find((s) => s.id === deletingId);

  // ---- categories ----
  const [newCat, setNewCat] = useState("");
  const [catPage, setCatPage] = useState(0);
  const [addError, setAddError] = useState<string | null>(null);
  // Confirmation pop-up shown after the name passes validation, before the category is saved.
  const [confirmingCat, setConfirmingCat] = useState<{ name: string; similar?: string } | null>(null);
  const [renaming, setRenaming] = useState<{ from: string; value: string; error: string | null } | null>(null);
  const [removing, setRemoving] = useState<{ name: string; moveTo: string; error: string | null } | null>(null);
  // Which category action is waiting for the server, so its button can show a spinner.
  const [catBusy, setCatBusy] = useState<"add" | "rename" | "remove" | null>(null);

  // Counts cover every status, so the admin sees all words a category change will touch.
  const catCounts = useMemo(() => {
    const m = new Map<string, { live: number; all: number }>();
    for (const s of slangs) {
      const c = m.get(s.category) ?? { live: 0, all: 0 };
      c.all += 1;
      if (s.status === "approved") c.live += 1;
      m.set(s.category, c);
    }
    return m;
  }, [slangs]);

  // Does the chip row need more than one line? Compare the first and last chip's row.
  useEffect(() => {
    const el = chipsRef.current;
    if (!el) return;
    const check = () => {
      const first = el.firstElementChild as HTMLElement | null;
      const last = el.lastElementChild as HTMLElement | null;
      setChipsOverflow(!!first && !!last && last.offsetTop > first.offsetTop);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab, categories]);

  const catPages = Math.max(1, Math.ceil(categories.length / CATS_PER_PAGE));
  const page = Math.min(catPage, catPages - 1); // stays valid after a removal empties the last page
  const pageCats = categories.slice(page * CATS_PER_PAGE, (page + 1) * CATS_PER_PAGE);

  // Live checks as the admin types; the store runs the same rules again on save.
  const addCheck = newCat.trim() ? checkCategoryName(newCat, categories) : null;
  const renameCheck = renaming ? checkCategoryName(renaming.value, categories, renaming.from) : null;
  const renameSimilar = renameCheck?.ok && renameCheck.similar && renameCheck.name !== renaming?.from ? renameCheck.similar : null;

  // Step 1: validate. Problems show inline and stop here; a valid name opens the confirmation pop-up.
  const submitNewCat = (e: FormEvent) => {
    e.preventDefault();
    const check = checkCategoryName(newCat, categories);
    if (!check.ok) {
      setAddError(check.error ?? "Couldn't add that category.");
      return;
    }
    setAddError(null);
    setConfirmingCat({ name: check.name, similar: check.similar });
  };

  // Step 2: the admin confirmed in the pop-up. The store runs the same checks again before saving.
  const confirmAddCat = () => {
    if (!confirmingCat || catBusy) return;
    const pending = confirmingCat;
    setCatBusy("add");
    void addCategory(pending.name, !!pending.similar).then((res) => {
    setCatBusy(null);
    setConfirmingCat(null);
    if (res.ok) {
      // Jump to the page the new category lands on (it is added at the end).
      setCatPage(Math.floor(categories.length / CATS_PER_PAGE));
      setNewCat("");
      setAddError(null);
    } else setAddError(res.error ?? "Couldn't add that category.");
    });
  };

  const saveRename = (e: FormEvent) => {
    e.preventDefault();
    if (!renaming || catBusy) return;
    const from = renaming;
    setCatBusy("rename");
    void renameCategory(from.from, from.value, !!renameSimilar).then((res) => {
      setCatBusy(null);
      if (res.ok) setRenaming(null);
      else setRenaming({ ...from, error: res.error ?? "Couldn't rename that category." });
    });
  };

  const openRemove = (name: string) => {
    const others = categories.filter((c) => c !== name);
    setRemoving({ name, moveTo: others.includes("Other") ? "Other" : others[0] ?? "", error: null });
  };

  const confirmRemove = () => {
    if (!removing || catBusy) return;
    const pending = removing;
    setCatBusy("remove");
    void removeCategory(pending.name, pending.moveTo).then((res) => {
    setCatBusy(null);
    if (res.ok) {
      if (cat === pending.name) setCat("All");
      setRemoving(null);
    } else setRemoving({ ...pending, error: res.error ?? "Couldn't remove that category." });
    });
  };

  const modal = (node: React.ReactNode) => (typeof document !== "undefined" ? createPortal(node, document.body) : null);
  const removingCount = removing ? catCounts.get(removing.name)?.all ?? 0 : 0;

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <h1 className="page-title">Word Library</h1>
      <p className="lead" style={{ marginBottom: 24 }}>
        Every published word, whoever submitted it. Edit or delete entries and manage the categories people can pick.
      </p>

      <div className="summary-row">
        <span className="summary-pill"><b>{approved.length}</b>published</span>
        <span className="summary-pill"><b>{categories.length}</b>categories</span>
      </div>

      <div className="filters" role="tablist" aria-label="Word Library sections">
        <button role="tab" aria-selected={tab === "words"} className={`fpill ${tab === "words" ? "on" : ""}`} onClick={() => setTab("words")}>
          Words<b>{approved.length}</b>
        </button>
        <button role="tab" aria-selected={tab === "categories"} className={`fpill ${tab === "categories" ? "on" : ""}`} onClick={() => setTab("categories")}>
          Categories<b>{categories.length}</b>
        </button>
      </div>

      {tab === "words" ? (
        <>
          <SearchBar value={q} onChange={setQ} placeholder="Search words, meanings, examples, or authors" label="Search the Word Library" />

          <div className="lib-catbar">
          <div
            ref={chipsRef}
            id="lib-cat-chips"
            className={`fchips lib-cats${chipsOverflow && !chipsOpen ? " is-collapsed" : ""}`}
            role="group"
            aria-label="Filter by category"
          >
            {["All", ...categories].map((c) => {
              const n = c === "All" ? approved.length : catCounts.get(c)?.live ?? 0;
              return (
                <button key={c} className={`fchip ${activeCat === c ? "on" : ""}`} onClick={() => setCat(c)} aria-pressed={activeCat === c}>
                  {c}
                  <small>{n}</small>
                </button>
              );
            })}
          </div>
          {chipsOverflow && (
            <button
              type="button"
              className={`lib-cats-toggle${chipsOpen ? " is-open" : ""}`}
              onClick={() => setChipsOpen((v) => !v)}
              aria-expanded={chipsOpen}
              aria-controls="lib-cat-chips"
              aria-label={chipsOpen ? "Show fewer categories" : "Show all categories"}
              title={chipsOpen ? "Show fewer categories" : "Show all categories"}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
                {chipsOpen ? <path d="M5 12h14" /> : <path d="M12 5v14M5 12h14" />}
              </svg>
            </button>
          )}
          </div>

          <p className="lib-count">
            {words.length} {words.length === 1 ? "entry" : "entries"}
            {activeCat !== "All" && <> in {activeCat}</>}
          </p>

          {approved.length === 0 ? (
            <div className="empty">
              <h2>No published words yet</h2>
              <p>Approved words from the review queue show up here.</p>
            </div>
          ) : words.length === 0 ? (
            <div className="empty">
              <p>{term ? <>No words match &ldquo;{q.trim()}&rdquo;{activeCat !== "All" && <> in {activeCat}</>}.</> : `No published words in ${activeCat} yet.`}</p>
            </div>
          ) : (
            <div className="sub-list">
              {words.map((s) => (
                <div key={s.id} className="sub-item lib-item" data-s="approved">
                  <div className="sub-top">
                    <h3>{s.word}</h3>
                    <span className="tag">{s.category}</span>
                  </div>
                  <WordSay partOfSpeech={s.partOfSpeech} pronunciation={s.pronunciation} />
                  <p>{s.meaning}</p>
                  <p style={{ marginTop: 10, color: "var(--ink)" }}>
                    <b>Example: </b>“{s.example}”
                  </p>
                  {s.origin && (
                    <p style={{ marginTop: 4 }}>
                      <b style={{ color: "var(--ink)" }}>Origin: </b>
                      {s.origin}
                    </p>
                  )}
                  <p className="sub-meta">
                    by {getUser(s.authorId)?.username ?? "unknown"}, added {timeAgo(s.createdAt)}, {formatNumber(s.views)} views
                  </p>
                  <div className="sub-actions">
                    <Link href={`/word/${s.slug}`} className="btn btn-ghost btn-sm">View</Link>
                    <button className="btn btn-ink btn-sm" onClick={() => setEditingId(s.id)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeletingId(s.id)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="lib-catman">
          <form className="lib-catadd" onSubmit={submitNewCat} noValidate>
            <label htmlFor="new-cat" className="lib-label">Add a category</label>
            <div className="lib-catadd-row">
              <input
                id="new-cat"
                value={newCat}
                maxLength={CATEGORY_MAX}
                placeholder="e.g. Food, School, K-pop"
                onChange={(e) => { setNewCat(e.target.value); setAddError(null); }}
                aria-invalid={!!addError || !!addCheck?.error}
                aria-describedby="new-cat-hint"
              />
              <button className="btn btn-ink" type="submit" disabled={!!addCheck?.error}>
                Add
              </button>
            </div>
            <div id="new-cat-hint" className={`hint ${addError || addCheck?.error ? "bad" : addCheck?.similar ? "warn" : ""}`} aria-live="polite">
              <span>
                {addError ??
                  addCheck?.error ??
                  (addCheck?.similar
                    ? `Looks a lot like "${addCheck.similar}". You'll be asked to confirm before it's added.`
                    : "Names must be unique. Similar names (plurals, typos) are flagged.")}
              </span>
              <span>{newCat.length}/{CATEGORY_MAX}</span>
            </div>
          </form>

          <ul className="lib-catlist" aria-label="Categories">
            {pageCats.map((c) => {
              const n = catCounts.get(c) ?? { live: 0, all: 0 };
              const isRenaming = renaming?.from === c;
              return (
                <li key={c} className="lib-catrow">
                  {isRenaming ? (
                    <form className="lib-catedit" onSubmit={saveRename} noValidate>
                      <label htmlFor={`rename-${c}`} className="sr-only">Rename {c}</label>
                      <input
                        id={`rename-${c}`}
                        value={renaming.value}
                        maxLength={CATEGORY_MAX}
                        autoFocus
                        onChange={(e) => setRenaming({ ...renaming, value: e.target.value, error: null })}
                        onKeyDown={(e) => { if (e.key === "Escape") setRenaming(null); }}
                        aria-invalid={!!renaming.error || !!renameCheck?.error}
                      />
                      <div className="lib-catrow-actions">
                        <button className="btn btn-ink btn-sm" type="submit" disabled={!!renameCheck?.error || catBusy === "rename"} aria-busy={catBusy === "rename"}>
                          <BusyLabel busy={catBusy === "rename"} text="Saving…">{renameSimilar ? "Save anyway" : "Save"}</BusyLabel>
                        </button>
                        <button className="btn btn-ghost btn-sm" type="button" disabled={catBusy === "rename"} onClick={() => setRenaming(null)}>Cancel</button>
                      </div>
                      {(renaming.error || renameCheck?.error) && (
                        <div className="hint bad lib-catedit-err" aria-live="polite"><span>{renaming.error ?? renameCheck?.error}</span></div>
                      )}
                      {!renaming.error && !renameCheck?.error && renameSimilar && (
                        <div className="hint warn lib-catedit-err" aria-live="polite">
                          <span>Looks a lot like &ldquo;{renameSimilar}&rdquo;. If it&apos;s really different, click Save anyway.</span>
                        </div>
                      )}
                    </form>
                  ) : (
                    <>
                      <div className="lib-catinfo">
                        <span className="lib-catname">{c}</span>
                        <span className="lib-catmeta">
                          {n.live} published{n.all > n.live && <>, {n.all - n.live} in review or rejected</>}
                        </span>
                      </div>
                      <div className="lib-catrow-actions">
                        <button className="btn btn-ghost btn-sm" onClick={() => setRenaming({ from: c, value: c, error: null })}>Rename</button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => openRemove(c)}
                          disabled={categories.length <= 1}
                          title={categories.length <= 1 ? "Keep at least one category" : undefined}
                        >
                          Remove
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {catPages > 1 && (
            <nav className="lib-pager" aria-label="Category pages">
              <span className="lib-pager-info">
                {page * CATS_PER_PAGE + 1}–{Math.min((page + 1) * CATS_PER_PAGE, categories.length)} of {categories.length}
              </span>
              <div className="lib-pager-btns">
                <button className="lib-pager-btn" onClick={() => setCatPage(page - 1)} disabled={page === 0} aria-label="Previous page">‹ Prev</button>
                {Array.from({ length: catPages }, (_, i) => (
                  <button
                    key={i}
                    className={`lib-pager-btn${i === page ? " on" : ""}`}
                    onClick={() => setCatPage(i)}
                    aria-current={i === page ? "page" : undefined}
                    aria-label={`Page ${i + 1}`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button className="lib-pager-btn" onClick={() => setCatPage(page + 1)} disabled={page >= catPages - 1} aria-label="Next page">Next ›</button>
              </div>
            </nav>
          )}
          <p className="lib-note">Renaming moves every word with it. Removing a category moves its words to another one you choose, so no entry is lost.</p>
        </div>
      )}

      {editing && modal(
        <div className="modal-backdrop" onClick={() => setEditingId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Edit ${editing.word}`}>
            <h3>Edit “{editing.word}”</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 18 }}>
              Changes go live right away. The word stays published.
            </p>
            <SubmitForm
              initial={toSubmitInput(editing)}
              ignoreId={editing.id}
              submitLabel="Save changes"
              confirmTitle="Save changes?"
              confirmText="The published entry will update for everyone right away."
              confirmLabel="Yes, save"
              onCancel={() => setEditingId(null)}
              onSubmit={(input) => {
                const res = updateSlang(editing.id, input);
                void Promise.resolve(res).then((done) => {
                  if (done.ok) setEditingId(null);
                });
                return res;
              }}
            />
          </div>
        </div>,
      )}

      {deleting && modal(
        <div className="modal-backdrop" onClick={() => { if (!deleteBusy) { setDeletingId(null); setDeleteError(null); } }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true" aria-label={`Delete ${deleting.word}`}>
            <h3>Delete “{deleting.word}”?</h3>
            <p>It will be removed from the archive for everyone, along with its views and links from related words. This can&apos;t be undone.</p>
            {deleteError && <div className="form-error" role="alert">{deleteError}</div>}
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" autoFocus disabled={deleteBusy} onClick={() => { setDeletingId(null); setDeleteError(null); }}>Cancel</button>
              <button
                className="btn btn-danger btn-sm"
                disabled={deleteBusy}
                aria-busy={deleteBusy}
                onClick={() => {
                  setDeleteBusy(true);
                  setDeleteError(null);
                  void deleteSlang(deleting.id).then((res) => {
                    setDeleteBusy(false);
                    if (res.ok) setDeletingId(null);
                    else setDeleteError(res.error ?? "Couldn't delete that word.");
                  });
                }}
              >
                <BusyLabel busy={deleteBusy} text="Deleting…">Yes, delete</BusyLabel>
              </button>
            </div>
          </div>
        </div>,
      )}

      {confirmingCat && modal(
        <div className="modal-backdrop" onClick={() => { if (!catBusy) setConfirmingCat(null); }}>
          <div
            className="modal cat-confirm"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => { if (e.key === "Escape") setConfirmingCat(null); }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cat-confirm-title"
          >
            <h3 id="cat-confirm-title">Add “{confirmingCat.name}”?</h3>
            <p>It will appear right away in the category filters and in the submit and edit forms.</p>
            <ul className="cat-confirm-checks" aria-label="Validation">
              <li className="ok">Name is {CATEGORY_MIN}–{CATEGORY_MAX} characters and uses allowed characters</li>
              <li className="ok">Not a duplicate of an existing category</li>
              {confirmingCat.similar ? (
                <li className="warn">Looks a lot like “{confirmingCat.similar}”. Only add it if it&apos;s really a different category.</li>
              ) : (
                <li className="ok">Not similar to an existing category</li>
              )}
            </ul>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" disabled={catBusy === "add"} onClick={() => setConfirmingCat(null)}>Cancel</button>
              <button className="btn btn-ink btn-sm" autoFocus onClick={confirmAddCat} disabled={catBusy === "add"} aria-busy={catBusy === "add"}>
                <BusyLabel busy={catBusy === "add"} text="Adding…">{confirmingCat.similar ? "Add anyway" : "Yes, add"}</BusyLabel>
              </button>
            </div>
          </div>
        </div>,
      )}

      {removing && modal(
        <div className="modal-backdrop" onClick={() => { if (!catBusy) setRemoving(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true" aria-label={`Remove ${removing.name}`}>
            <h3>Remove “{removing.name}”?</h3>
            {removingCount > 0 ? (
              <>
                <p>
                  {removingCount} {removingCount === 1 ? "word uses" : "words use"} this category. Pick where {removingCount === 1 ? "it goes" : "they go"} so nothing is lost.
                </p>
                <div className="field">
                  <label htmlFor="move-to">Move words to</label>
                  <select id="move-to" value={removing.moveTo} onChange={(e) => setRemoving({ ...removing, moveTo: e.target.value, error: null })}>
                    {categories.filter((c) => c !== removing.name).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <p>No words use this category, so nothing needs to move.</p>
            )}
            {removing.error && <div className="form-error" role="alert">{removing.error}</div>}
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" autoFocus disabled={catBusy === "remove"} onClick={() => setRemoving(null)}>Cancel</button>
              <button className="btn btn-danger btn-sm" onClick={confirmRemove} disabled={catBusy === "remove"} aria-busy={catBusy === "remove"}>
                <BusyLabel busy={catBusy === "remove"} text="Removing…">Yes, remove</BusyLabel>
              </button>
            </div>
          </div>
        </div>,
      )}
    </div>
  );
}

export default function WordLibraryPage() {
  return (
    <Guard role="admin" fallback={<WordLibrarySkeleton />}>
      <Content />
    </Guard>
  );
}
