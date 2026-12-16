"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AdSlot from "@/components/AdSlot";
import { LeaderboardContentSkeleton } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import type { LeaderRow } from "@/lib/types";

export default function LeaderboardPage() {
  const { ready, leaders, currentUser } = useStore();
  const [tab, setTab] = useState<0 | 1>(0);

  useEffect(() => {
    if (window.self !== window.top) document.body.classList.add("in-iframe");
    return () => document.body.classList.remove("in-iframe");
  }, []);

  const score = (r: LeaderRow) => (tab === 0 ? r.totalViews : r.approvedCount);
  const sorted = useMemo(
    () =>
      [...leaders].sort((a, b) =>
        tab === 0 ? b.totalViews - a.totalViews || b.approvedCount - a.approvedCount : b.approvedCount - a.approvedCount || b.totalViews - a.totalViews,
      ),
    [leaders, tab],
  );
  const rows = sorted.slice(0, 10);
  const maxScore = Math.max(1, ...rows.map(score));
  const unit = tab === 0 ? "views" : "published words";
  const sub = (r: LeaderRow) => (tab === 0 ? `${r.approvedCount} words` : `${r.totalViews.toLocaleString()} views`);
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);

  const myIndex = currentUser ? sorted.findIndex((r) => r.user.id === currentUser.id) : -1;
  const me = myIndex >= 0 ? sorted[myIndex] : null;

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <h1 className="page-title">Top 10</h1>
      <p className="lead" style={{ marginBottom: 28 }}>
        Most viewed counts every view on your published words. Most published counts how many of your words made it into the archive. Pending and rejected words don&apos;t count.
      </p>

      <div className="tabs" data-i={tab} role="tablist">
        <span className="tab-pill" />
        <button role="tab" aria-selected={tab === 0} className="tab" onClick={() => setTab(0)}>
          Most viewed
        </button>
        <button role="tab" aria-selected={tab === 1} className="tab" onClick={() => setTab(1)}>
          Most published
        </button>
      </div>

      {currentUser && currentUser.role !== "admin" && (
        <div className="you-card">
          {me ? (
            <>
              <b>#{myIndex + 1}</b>
              <span>
                You have {score(me).toLocaleString()} {unit}. {myIndex < 10 ? "You're in the Top 10." : `Keep going to break into the Top 10.`}
              </span>
            </>
          ) : (
            <>
              <span>You aren&apos;t ranked yet. Get a word approved to join the board.</span>
              <Link href="/submit" className="btn btn-ink btn-sm">
                Add Slang
              </Link>
            </>
          )}
        </div>
      )}

      <div className="ad-wrap" data-ad-zone="leaderboard:above-podium">
        <AdSlot zone="leaderboard:above-podium" />
      </div>

      {!ready ? (
        <LeaderboardContentSkeleton />
      ) : rows.length === 0 ? (
        <div className="empty">
          <svg className="empty-ico" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
            <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
          </svg>
          <h2>No contributors yet</h2>
          <p>Approved words will put people on the board.</p>
        </div>
      ) : (
        <div key={tab}>
          <div className="podium">
            {podium.map((r, i) => (
              <div key={r.user.id} className={`pod p${i + 1}`}>
                <span className="place">{i + 1}</span>
                <span className="avatar">{r.user.username[0].toUpperCase()}</span>
                <b>
                  {r.user.username}
                  {currentUser?.id === r.user.id && <span className="me-tag">YOU</span>}
                </b>
                <span className="score">{score(r).toLocaleString()}</span>
                <small>{unit}</small>
                <small>{sub(r)}</small>
              </div>
            ))}
          </div>

          <div className="lb-list">
            {rest.map((r, i) => (
              <div key={r.user.id} className={`lb-row ${currentUser?.id === r.user.id ? "me" : ""}`} style={{ animationDelay: `${i * 50}ms` }}>
                <span className="rank">{i + 4}</span>
                <span className="lb-name">
                  <span className="avatar">{r.user.username[0].toUpperCase()}</span>
                  <span>
                    {r.user.username}
                    {currentUser?.id === r.user.id && <span className="me-tag">YOU</span>}
                  </span>
                </span>
                <span className="lb-score">
                  {score(r).toLocaleString()}
                  <small>
                    {unit}, {sub(r)}
                  </small>
                </span>
                <span className="lb-bar" style={{ width: `${(score(r) / maxScore) * 100}%`, animationDelay: `${i * 50 + 200}ms` }} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="ad-wrap" data-ad-zone="leaderboard:below-list">
        <AdSlot zone="leaderboard:below-list" />
      </div>
    </div>
  );
}
