"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import Guard from "@/components/Guard";
import SearchBar from "@/components/SearchBar";
import { MyWordsSkeleton } from "@/components/Skeletons";
import SlangCard from "@/components/SlangCard";
import StatusBadge from "@/components/StatusBadge";
import SubmitForm from "@/components/SubmitForm";
import { useStore } from "@/lib/store";
import type { SlangStatus } from "@/lib/types";
import { formatNumber, timeAgo } from "@/lib/utils";

type Filter = "all" | SlangStatus;

function Stepper({ status, direct = false }: { status: SlangStatus; direct?: boolean }) {
  if (direct && status === "approved") {
    return (
      <div className="stepper" aria-label="Status: published">
        <div className="st done">
          <i>✓</i>Submitted
        </div>
        <span className="st-line on" />
        <div className="st done">
          <i>✓</i>Live
        </div>
      </div>
    );
  }
  const reviewed = status !== "pending";
  return (
    <div className="stepper" aria-label={`Status: ${status}`}>
      <div className="st done">
        <i>✓</i>Submitted
      </div>
      <span className={`st-line ${reviewed ? "on" : ""}`} />
      <div className={`st ${reviewed ? "done" : "now"}`}>
        <i>{reviewed ? "✓" : ""}</i>Admin review
      </div>
      <span className={`st-line ${reviewed ? "on" : ""}`} />
      <div className={`st ${status === "approved" ? "done" : status === "rejected" ? "bad" : ""}`}>
        <i>{status === "approved" ? "✓" : status === "rejected" ? "!" : ""}</i>
        {status === "rejected" ? "Rejected" : "Live"}
      </div>
    </div>
  );
}

function Content() {
  const { mySubmissions, resubmit, currentUser } = useStore();
  const router = useRouter();
  // For admins this page is replaced by the Word Library.
  useEffect(() => {
    if (currentUser?.role === "admin") router.replace("/admin/library");
  }, [currentUser, router]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  if (currentUser?.role === "admin") return null; // redirecting to the Word Library

  const count = (s: SlangStatus) => mySubmissions.filter((x) => x.status === s).length;
  const term = q.trim().toLowerCase();
  const list = mySubmissions.filter(
    (s) =>
      (filter === "all" || s.status === filter) &&
      (!term || s.word.toLowerCase().includes(term) || s.meaning.toLowerCase().includes(term) || s.category.toLowerCase().includes(term)),
  );
  const editing = mySubmissions.find((s) => s.id === editingId);
  // Only published (approved) words have public views. Same numbers as each word's page.
  const live = mySubmissions.filter((s) => s.status === "approved").sort((a, b) => b.views - a.views || a.word.localeCompare(b.word));
  const totalViews = live.reduce((n, s) => n + s.views, 0);

  const pills: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "All", n: mySubmissions.length },
    { id: "pending", label: "In review", n: count("pending") },
    { id: "approved", label: "Approved", n: count("approved") },
    { id: "rejected", label: "Rejected", n: count("rejected") },
  ];

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <div className="section-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 6 }}>My words</h1>
          <p className="lead">{count("approved") > 0 ? `${formatNumber(totalViews)} views across ${count("approved")} approved words.` : "Track every word you submit."}</p>
        </div>
      </div>

      {mySubmissions.length > 0 && (
        <SearchBar value={q} onChange={setQ} placeholder="Search your words, meanings, or categories" label="Search my words" />
      )}

      <div className="filters" role="group" aria-label="Filter by status">
        {pills.map((p) => (
          <button key={p.id} className={`fpill ${filter === p.id ? "on" : ""}`} onClick={() => setFilter(p.id)} aria-pressed={filter === p.id}>
            {p.label}
            <b>{p.n}</b>
          </button>
        ))}
      </div>

      {mySubmissions.length === 0 ? (
        <div className="empty">
          <svg className="empty-ico" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
            <path d="M14 3H6v18h12V7z" />
            <path d="M14 3v4h4" />
            <path d="M9 12h6M9 16h4" />
          </svg>
          <h2>Nothing submitted yet</h2>
          <p style={{ marginBottom: 20 }}>Add the first word you know the archive is missing.</p>
          <Link href="/submit" className="btn btn-primary">
            Submit your first word
          </Link>
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <p>{term ? <>No words match &ldquo;{q.trim()}&rdquo;.</> : filter === "approved" ? "None of your words are live yet. Their views will show here once they are." : "No words with this status."}</p>
        </div>
      ) : filter === "approved" ? (
        <>
          <p className="views-summary">
            <b title={`${totalViews.toLocaleString("en")} views`}>{formatNumber(totalViews)}</b> total views across {live.length} live{" "}
            {live.length === 1 ? "word" : "words"}, most viewed first. Only published words count.
          </p>
          <div className="dict-grid">
            {live.filter((s) => list.includes(s)).map((s) => (
              <SlangCard key={s.id} slang={s} q={q} showViews />
            ))}
          </div>
        </>
      ) : (
        <div className="sub-list">
          {list.map((s, i) => {
            const isDirect = s.status === "approved" && !s.reviewedAt;
            return (
              <div key={s.id} className="sub-item" data-s={s.status} style={{ animationDelay: `${i * 50}ms` }}>
                <div className="sub-top">
                  <h3>{s.word}</h3>
                  <StatusBadge status={s.status} label={isDirect ? "Published" : undefined} />
                </div>
                <p>{s.meaning}</p>
                <Stepper status={s.status} direct={isDirect} />
                <p className="sub-meta">
                  {s.category}, {isDirect ? "published" : "submitted"} {timeAgo(s.createdAt)}
                  {s.status === "approved" && <>, {formatNumber(s.views)} views</>}
                </p>

              {s.status === "rejected" && s.rejectionReason && (
                <div className="reason">
                  <b>Why it wasn&apos;t approved</b>
                  {s.rejectionReason}
                </div>
              )}

              <div className="sub-actions">
                {s.status === "approved" && (
                  <Link href={`/word/${s.slug}`} className="btn btn-ghost btn-sm">
                    View in the archive
                  </Link>
                )}
                {s.status === "rejected" && (
                  <button className="btn btn-ink btn-sm" onClick={() => setEditingId(s.id)}>
                    Edit and resubmit
                  </button>
                )}
              </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && typeof document !== "undefined" && createPortal(
        <div className="modal-backdrop" onClick={() => setEditingId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Edit and resubmit">
            <h3>Edit and resubmit</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 18 }}>
              Fix what the admin pointed out, then send it back for review.
            </p>
            <SubmitForm
              initial={{ word: editing.word, meaning: editing.meaning, example: editing.example, origin: editing.origin, category: editing.category, relatedIds: editing.relatedIds ?? [] }}
              ignoreId={editing.id}
              submitLabel="Resubmit"
              onCancel={() => setEditingId(null)}
              onSubmit={(input) => {
                const res = resubmit(editing.id, input);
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
    </div>
  );
}

export default function MySubmissionsPage() {
  return (
    <Guard fallback={<MyWordsSkeleton />}>
      <Content />
    </Guard>
  );
}
