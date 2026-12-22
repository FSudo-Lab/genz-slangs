"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Guard from "@/components/Guard";
import SearchBar from "@/components/SearchBar";
import { ReviewQueueSkeleton } from "@/components/Skeletons";
import StatusBadge from "@/components/StatusBadge";
import { useStore } from "@/lib/store";
import { timeAgo } from "@/lib/utils";
import BusyLabel from "@/components/BusyLabel";
import SubmitForm from "@/components/SubmitForm";
import WordSay from "@/components/WordSay";
import { toSubmitInput } from "@/lib/utils";

const TEMPLATES = [
  "Not widely used yet. Add a source or more examples, then resubmit.",
  "Too close to a word that is already in the archive.",
  "The meaning is unclear. Explain it in simpler words.",
  "The example doesn't show how people really use it.",
  "Contains content we can't publish.",
];

function Content() {
  const { pending, approved, slangs, getUser, approve, reject, updateSlang } = useStore();
  const [tab, setTab] = useState<"pending" | "rejected" | "reviewed">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approveErrors, setApproveErrors] = useState<Record<string, string>>({});
  // The dialog stays open with a spinner until the server answers.
  const [approveBusy, setApproveBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);
  // GA-39: edit a waiting word (every field, including part of speech and pronunciation) before approving or rejecting it.
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleApprove = async (id: string) => {
    if (approveBusy) return;
    setApproveBusy(true);
    const res = await approve(id);
    setApproveBusy(false);
    setApprovingId(null);
    setApproveErrors((prev) => {
      const next = { ...prev };
      if (res.ok) delete next[id];
      else next[id] = res.error ?? "Couldn't approve this word.";
      return next;
    });
  };

  const rejected = useMemo(
    () => slangs.filter((s) => s.status === "rejected").sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? "")),
    [slangs],
  );
  const reviewed = useMemo(
    () =>
      slangs
        .filter((s) => s.status !== "pending" && Boolean(s.reviewedAt))
        .sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? ""))
        .slice(0, 20),
    [slangs],
  );
  const term = q.trim().toLowerCase();
  const matches = (s: (typeof slangs)[number]) =>
    !term ||
    s.word.toLowerCase().includes(term) ||
    s.meaning.toLowerCase().includes(term) ||
    s.category.toLowerCase().includes(term) ||
    (getUser(s.authorId)?.username.toLowerCase().includes(term) ?? false);
  const shownPending = pending.filter(matches);
  const shownReviewed = reviewed.filter(matches);
  const shownRejected = rejected.filter(matches);
  const listShown = tab === "rejected" ? shownRejected : shownReviewed;
  const noMatch = (
    <div className="empty">
      <p>No words match &ldquo;{q.trim()}&rdquo;.</p>
    </div>
  );
  const editing = pending.find((s) => s.id === editingId);
  const target = pending.find((s) => s.id === rejectingId);
  const approveTarget = pending.find((s) => s.id === approvingId);
  // GA-39: a word needs its part of speech and pronunciation before it can go live (the API checks this too).
  const missing = approveTarget
    ? [!approveTarget.partOfSpeech && "Part of speech", !approveTarget.pronunciation?.trim() && "Pronunciation"].filter(
        (m): m is string => Boolean(m)
      )
    : [];

  const close = () => {
    if (rejectBusy) return;
    setRejectingId(null);
    setReason("");
    setError(null);
  };
  const confirmReject = async () => {
    if (rejectBusy) return;
    if (reason.trim().length < 5) return setError("Write a reason of at least 5 characters so the user knows what to fix.");
    if (!rejectingId) return;
    setRejectBusy(true);
    const res = await reject(rejectingId, reason);
    setRejectBusy(false);
    if (!res.ok) return setError(res.error ?? "Couldn't reject this word. Try again.");
    setRejectingId(null);
    setReason("");
    setError(null);
  };

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <h1 className="page-title">Review queue</h1>
      <p className="lead" style={{ marginBottom: 24 }}>
        Approve words that are real and widely used. A rejection needs a reason, and the user sees it.
      </p>

      <div className="summary-row">
        <span className="summary-pill"><b>{pending.length}</b>waiting</span>
        <span className="summary-pill"><b>{approved.length}</b>approved</span>
        <span className="summary-pill"><b>{rejected.length}</b>rejected</span>
      </div>

      <div className="filters" role="tablist">
        <button role="tab" aria-selected={tab === "pending"} className={`fpill ${tab === "pending" ? "on" : ""}`} onClick={() => setTab("pending")}>
          Waiting<b>{pending.length}</b>
        </button>
        <button role="tab" aria-selected={tab === "rejected"} className={`fpill ${tab === "rejected" ? "on" : ""}`} onClick={() => setTab("rejected")}>
          Rejected<b>{rejected.length}</b>
        </button>
        <button role="tab" aria-selected={tab === "reviewed"} className={`fpill ${tab === "reviewed" ? "on" : ""}`} onClick={() => setTab("reviewed")}>
          Recently reviewed<b>{reviewed.length}</b>
        </button>
      </div>

      <SearchBar
        value={q}
        onChange={setQ}
        placeholder={`Search ${tab === "pending" ? "waiting" : tab === "rejected" ? "rejected" : "reviewed"} words, meanings, or authors`}
        label={tab === "pending" ? "Search waiting words" : tab === "rejected" ? "Search rejected words" : "Search recently reviewed words"}
      />

      {tab === "pending" ? (
        pending.length === 0 ? (
          <div className="empty">
            <svg className="empty-ico" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="m8.5 12.5 2.5 2.5 5-5.5" />
            </svg>
            <h2>Queue is clear</h2>
            <p>Nothing is waiting for review.</p>
          </div>
        ) : shownPending.length === 0 ? (
          noMatch
        ) : (
          <div className="sub-list">
            {shownPending.map((s, i) => {
              const author = getUser(s.authorId);
              return (
                <div key={s.id} className="sub-item" data-s="pending" style={{ animationDelay: `${i * 50}ms` }}>
                  <div className="sub-top">
                    <h3>{s.word}</h3>
                    <span className={`tag ${s.category}`}>{s.category}</span>
                  </div>
                  <WordSay partOfSpeech={s.partOfSpeech} pronunciation={s.pronunciation} />
                  {!s.partOfSpeech && !s.pronunciation && <p className="sub-meta" style={{ marginTop: 4 }}>No part of speech or pronunciation given.</p>}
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
                    by {author?.username ?? "unknown"}, {timeAgo(s.createdAt)}
                  </p>
                  {approveErrors[s.id] && <div className="form-error" role="alert" style={{ marginTop: 12 }}>Can't approve yet: {approveErrors[s.id]}</div>}
                  <div className="sub-actions">
                    <button className="btn btn-ok btn-sm" onClick={() => setApprovingId(s.id)}>
                      Approve
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => setRejectingId(s.id)}>
                      Reject with reason
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(s.id)}>
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : listShown.length === 0 && term ? (
        noMatch
      ) : listShown.length === 0 ? (
        <div className="empty">
          <h2>{tab === "rejected" ? "No rejected words" : "Nothing reviewed yet"}</h2>
          <p>{tab === "rejected" ? "Words you reject will be listed here with the reason." : "Approved and rejected words will show up here."}</p>
        </div>
      ) : (
        <div className="sub-list">
          {listShown.map((s) => (
            <div key={s.id} className="sub-item" data-s={s.status}>
              <div className="sub-top">
                <h3>{s.word}</h3>
                <StatusBadge status={s.status} />
              </div>
              <p className="sub-meta">
                by {getUser(s.authorId)?.username ?? "unknown"}, reviewed {s.reviewedAt ? timeAgo(s.reviewedAt) : ""}
              </p>
              {s.rejectionReason && (
                <div className="reason">
                  <b>Reason given</b>
                  {s.rejectionReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {approveTarget && missing.length > 0 && typeof document !== "undefined" && createPortal(
        <div className="modal-backdrop" onClick={() => setApprovingId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true" aria-labelledby="missing-title">
            <h3 id="missing-title">“{approveTarget.word}” isn&apos;t complete yet</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 12 }}>
              Add these before you approve it:
            </p>
            <ul className="missing-list">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setApprovingId(null)}>Cancel</button>
              <button
                className="btn btn-primary btn-sm"
                autoFocus
                onClick={() => {
                  setEditingId(approveTarget.id);
                  setApprovingId(null);
                }}
              >
                Edit details
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {approveTarget && missing.length === 0 && typeof document !== "undefined" && createPortal(
        <div className="modal-backdrop" onClick={() => { if (!approveBusy) setApprovingId(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Approve submission">
            <h3>Approve “{approveTarget.word}”?</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 16 }}>
              It will go live in the archive right away and the author will be notified.
            </p>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" autoFocus onClick={() => setApprovingId(null)} disabled={approveBusy}>Cancel</button>
              <button
                className="btn btn-ok btn-sm"
                disabled={approveBusy}
                aria-busy={approveBusy}
                onClick={() => void handleApprove(approveTarget.id)}
              >
                <BusyLabel busy={approveBusy} text="Approving…">Yes, approve</BusyLabel>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {editing && typeof document !== "undefined" && createPortal(
        <div className="modal-backdrop" onClick={() => setEditingId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Edit ${editing.word}`}>
            <h3>Edit “{editing.word}”</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 18 }}>
              Fix anything before you decide. The word stays in the queue until you approve or reject it.
            </p>
            <SubmitForm
              initial={toSubmitInput(editing)}
              ignoreId={editing.id}
              submitLabel="Save changes"
              confirmTitle="Save changes?"
              confirmText="The word stays waiting for review with your changes."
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
        document.body
      )}

      {target && typeof document !== "undefined" && createPortal(
        <div className="modal-backdrop" onClick={close}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Reject submission">
            <h3>Reject “{target.word}”?</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 16 }}>
              Pick a quick reason or write your own. The user will see it and can fix and resubmit.
            </p>
            <div className="rtemplates">
              {TEMPLATES.map((t) => (
                <button key={t} type="button" className="rt" onClick={() => { setReason(t); setError(null); }}>
                  {t.split(".")[0]}
                </button>
              ))}
            </div>
            <div className="form">
              {error && <div className="form-error" role="alert">{error}</div>}
              <div className="field">
                <textarea autoFocus value={reason} maxLength={240} placeholder="What should the user change?" onChange={(e) => setReason(e.target.value)} />
                <div className="hint"><span /><span>{reason.length}/240</span></div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={close} disabled={rejectBusy}>Cancel</button>
              <button className="btn btn-danger btn-sm" onClick={() => void confirmReject()} disabled={rejectBusy} aria-busy={rejectBusy}>
                <BusyLabel busy={rejectBusy} text="Rejecting…">Reject with this reason</BusyLabel>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Guard role="admin" fallback={<ReviewQueueSkeleton />}>
      <Content />
    </Guard>
  );
}
