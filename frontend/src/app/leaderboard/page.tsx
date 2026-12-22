"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AdSlot from "@/components/AdSlot";
import { LeaderboardContentSkeleton } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import type { QuizLeaderboard } from "@/lib/types";

type Tab = 0 | 1 | 2;

/** One board row, whatever the tab: who, the ranked number, and a short detail line. */
interface BoardRow {
  user: { id: string; username: string };
  score: number;
  sub: string;
}

const pct = (right: number, total: number) => (total ? Math.round((right / total) * 100) : 0);

export default function LeaderboardPage() {
  const { ready, leaders, currentUser, loadQuizLeaderboard } = useStore();
  const [tab, setTab] = useState<Tab>(0);
  const [quiz, setQuiz] = useState<QuizLeaderboard | null>(null);
  const [quizFailed, setQuizFailed] = useState(false);

  useEffect(() => {
    if (window.self !== window.top) document.body.classList.add("in-iframe");
    // /leaderboard?tab=quiz opens the Quiz tab (linked from the quiz page).
    if (new URLSearchParams(window.location.search).get("tab") === "quiz") setTab(2);
    return () => document.body.classList.remove("in-iframe");
  }, []);

  // GA-38: the quiz board comes from the API when its tab is open, and again after logging in or out.
  const viewerId = currentUser?.id ?? null;
  useEffect(() => {
    if (tab !== 2) return;
    let live = true;
    setQuizFailed(false);
    loadQuizLeaderboard()
      .then((board) => live && setQuiz(board))
      .catch(() => live && setQuizFailed(true));
    return () => {
      live = false;
    };
  }, [tab, viewerId, loadQuizLeaderboard]);

  const contributors = useMemo<BoardRow[]>(
    () =>
      [...leaders]
        .sort((a, b) =>
          tab === 0 ? b.totalViews - a.totalViews || b.approvedCount - a.approvedCount : b.approvedCount - a.approvedCount || b.totalViews - a.totalViews,
        )
        .map((r) => ({
          user: r.user,
          score: tab === 0 ? r.totalViews : r.approvedCount,
          sub: tab === 0 ? `${r.approvedCount} words` : `${r.totalViews.toLocaleString()} views`,
        })),
    [leaders, tab],
  );
  const quizRow = (r: QuizLeaderboard["top"][number]): BoardRow => ({
    user: r.user,
    score: r.score,
    sub: `${pct(r.score, r.answered)}% right, ${r.rounds} ${r.rounds === 1 ? "round" : "rounds"}`,
  });

  const sorted = tab === 2 ? (quiz?.top ?? []).map(quizRow) : contributors;
  const boardReady = tab === 2 ? quiz !== null || quizFailed : ready;
  const rows = sorted.slice(0, 10);
  const unit = tab === 0 ? "views" : tab === 1 ? "published words" : "correct answers";
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);

  // The quiz board only sends the Top 10, so the API gives the player's own rank separately.
  const myIndex =
    tab === 2 ? (quiz?.myRank ?? 0) - 1 : currentUser ? sorted.findIndex((r) => r.user.id === currentUser.id) : -1;
  const me = tab === 2 ? (quiz?.me ? quizRow(quiz.me) : null) : myIndex >= 0 ? sorted[myIndex] : null;

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <h1 className="page-title">Top 10</h1>
      <p className="lead" style={{ marginBottom: 28 }}>
        Most viewed counts every view on your published words. Most published counts how many of your words made it into the archive. Pending and rejected words don&apos;t count. Quiz counts every right answer in the slang quiz.
      </p>

      <div className="tabs tabs-3" data-i={tab} role="tablist">
        <span className="tab-pill" />
        <button role="tab" aria-selected={tab === 0} className="tab" onClick={() => setTab(0)}>
          Most viewed
        </button>
        <button role="tab" aria-selected={tab === 1} className="tab" onClick={() => setTab(1)}>
          Most published
        </button>
        <button role="tab" aria-selected={tab === 2} className="tab" onClick={() => setTab(2)}>
          Quiz
        </button>
      </div>

      {currentUser && currentUser.role !== "admin" && (
        <div className="you-card">
          {me ? (
            <>
              <b>#{myIndex + 1}</b>
              <span>
                You have {me.score.toLocaleString()} {unit}. {myIndex < 10 ? "You're in the Top 10." : `Keep going to break into the Top 10.`}
              </span>
            </>
          ) : tab === 2 ? (
            <>
              <span>You aren&apos;t ranked yet. Answer a quiz question to join the board.</span>
              <Link href="/quiz" className="btn btn-ink btn-sm">
                Play the quiz
              </Link>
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

      {!boardReady ? (
        <LeaderboardContentSkeleton />
      ) : tab === 2 && quizFailed ? (
        <div className="empty">
          <h2>Couldn&apos;t load the quiz board</h2>
          <p>Check your connection and open the tab again.</p>
        </div>
      ) : rows.length === 0 && tab === 2 ? (
        <div className="empty">
          <h2>No quiz players yet</h2>
          <p style={{ marginBottom: 20 }}>Be the first on the board.</p>
          <Link href="/quiz" className="btn btn-primary">
            Play the quiz
          </Link>
        </div>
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
                {i === 0 && (
                  <svg className="pod-crown" width="34" height="26" viewBox="0 0 34 26" role="img" aria-label="Top spot">
                    <path d="M2 8l8 7 7-13 7 13 8-7-3 16H5z" fill="currentColor" />
                  </svg>
                )}
                <span className="place">{i + 1}</span>
                <span className="avatar">{r.user.username[0].toUpperCase()}</span>
                <b>
                  {r.user.username}
                  {currentUser?.id === r.user.id && <span className="me-tag">YOU</span>}
                </b>
                <span className="score">{r.score.toLocaleString()}</span>
                <small>{unit}</small>
                <small>{r.sub}</small>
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
                  {r.score.toLocaleString()}
                  <small>
                    {unit}, {r.sub}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
