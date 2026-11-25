"use client";

import Link from "next/link";
import { useState } from "react";
import Guard from "@/components/Guard";
import StatusBadge from "@/components/StatusBadge";
import SubmitForm from "@/components/SubmitForm";
import { useStore } from "@/lib/store";
import type { SlangStatus } from "@/lib/types";
import { formatNumber, timeAgo } from "@/lib/utils";

type Filter = "all" | SlangStatus;

function Stepper({ status }: { status: SlangStatus }) {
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
        {status === "rejected" ? "Needs changes" : "Live"}
      </div>
    </div>
  );
}

function Content() {
  const { mySubmissions, resubmit } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const count = (s: SlangStatus) => mySubmissions.filter((x) => x.status === s).length;
  const list = filter === "all" ? mySubmissions : mySubmissions.filter((s) => s.status === filter);
  const editing = mySubmissions.find((s) => s.id === editingId);
  const totalViews = mySubmissions.filter((s) => s.status === "approved").reduce((n, s) => n + s.views, 0);

  const pills: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "All", n: mySubmissions.length },
    { id: "pending", label: "In review", n: count("pending") },
    { id: "approved", label: "Approved", n: count("approved") },
    { id: "rejected", label: "Needs changes", n: count("rejected") },
  ];

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <div className="section-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 6 }}>My words</h1>
          <p className="lead">{count("approved") > 0 ? `${formatNumber(totalViews)} views across ${count("approved")} approved words.` : "Track every word you submit."}</p>
        </div>
        <Link href="/submit" className="btn btn-primary">
          + Submit a word
        </Link>
      </div>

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
          <span className="big">✍️</span>
          <h2>Nothing submitted yet</h2>
          <p style={{ marginBottom: 20 }}>Add the first word you know the archive is missing.</p>
          <Link href="/submit" className="btn btn-primary">
            Submit your first word
          </Link>
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <p>No words with this status.</p>
        </div>
      ) : (
        <div className="sub-list">
          {list.map((s, i) => (
            <div key={s.id} className="sub-item" data-s={s.status} style={{ animationDelay: `${i * 50}ms` }}>
              <div className="sub-top">
                <h3>{s.word}</h3>
                <StatusBadge status={s.status} />
              </div>
              <p>{s.meaning}</p>
              <Stepper status={s.status} />
              <p className="sub-meta">
                {s.category}, submitted {timeAgo(s.createdAt)}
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
          ))}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditingId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Edit and resubmit">
            <h3>Edit and resubmit</h3>
            <p className="lead" style={{ fontSize: "0.98rem", marginBottom: 18 }}>
              Fix what the admin pointed out, then send it back for review.
            </p>
            <SubmitForm
              initial={{ word: editing.word, meaning: editing.meaning, example: editing.example, origin: editing.origin, category: editing.category }}
              ignoreId={editing.id}
              submitLabel="Resubmit"
              onCancel={() => setEditingId(null)}
              onSubmit={(input) => {
                const res = resubmit(editing.id, input);
                if (res.ok) setEditingId(null);
                return res;
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function MySubmissionsPage() {
  return (
    <Guard>
      <Content />
    </Guard>
  );
}
