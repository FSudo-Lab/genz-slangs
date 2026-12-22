"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AdSlot from "@/components/AdSlot";
import WordSay from "@/components/WordSay";
import { WordDetailSkeleton } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import { formatNumber, timeAgo } from "@/lib/utils";

export default function WordPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { ready, getBySlug, getUser, recordView, approved, currentUser, pushToast } = useStore();
  const [copied, setCopied] = useState<"def" | "link" | null>(null);

  const slang = getBySlug(params.slug);
  const id = slang?.id;

  // Counted by the API: once per signed-in user, or once per guest browser every 24 hours.
  useEffect(() => {
    if (ready && id) recordView(id);
  }, [ready, id, recordView]);

  const sorted = useMemo(() => [...approved].sort((a, b) => a.word.localeCompare(b.word)), [approved]);

  if (!ready) return <WordDetailSkeleton />;

  if (!slang)
    return (
      <div className="container section">
        <div className="empty">
          <svg className="empty-ico" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5M8.5 8.5l5 5M13.5 8.5l-5 5" />
          </svg>
          <h2>Word not found</h2>
          <p style={{ marginBottom: 20 }}>It isn&apos;t in the archive yet, or an admin hasn&apos;t approved it.</p>
          <Link href="/archive" className="btn btn-primary">
            Back to the archive
          </Link>
        </div>
      </div>
    );

  const author = getUser(slang.authorId);
  const explicitRelated = (slang.relatedIds ?? [])
    .map((rid) => approved.find((s) => s.id === rid && s.id !== slang.id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const explicitSet = new Set(explicitRelated.map((s) => s.id));
  const fallbackRelated = approved.filter(
    (s) => s.category === slang.category && s.id !== slang.id && !explicitSet.has(s.id),
  );
  const related = [...explicitRelated, ...fallbackRelated].slice(0, 5);
  const i = sorted.findIndex((s) => s.id === slang.id);
  const prev = sorted[(i - 1 + sorted.length) % sorted.length];
  const next = sorted[(i + 1) % sorted.length];

  const copy = async (what: "def" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "def" ? `${slang.word}: ${slang.meaning}` : window.location.href);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      pushToast("Couldn't copy. Your browser blocked clipboard access.", "error");
    }
  };

  const listen = () => {
    if (typeof speechSynthesis === "undefined") return pushToast("Your browser can't read words aloud.", "error");
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(slang.word));
  };

  const surprise = () => {
    const pool = approved.filter((s) => s.id !== slang.id);
    if (pool.length) router.push(`/word/${pool[Math.floor(Math.random() * pool.length)].slug}`);
  };

  return (
    <div className="container section" style={{ paddingTop: 20 }}>
      <Link href="/archive" className="back">
        ← All words
      </Link>

      <div className="word-hero">
        <span className={`tag ${slang.category}`}>{slang.category}</span>
        <h1 className="word-big">{slang.word}</h1>
        <WordSay partOfSpeech={slang.partOfSpeech} pronunciation={slang.pronunciation} />
        <p className="meaning">{slang.meaning}</p>
        <div className="actions">
          <button className="btn btn-primary btn-sm" onClick={listen}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
            Listen
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => copy("def")}>
            {copied === "def" ? "Copied" : "Copy definition"}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => copy("link")}>
            {copied === "link" ? "Link copied" : "Copy link"}
          </button>
          <button className="btn btn-line btn-sm" onClick={surprise}>
            Random word
          </button>
        </div>
      </div>

      <div className="ad-wrap" data-ad-zone="word:below-hero">
        <AdSlot zone="word:below-hero" />
      </div>

      <div className="detail-grid">
        <div style={{ display: "grid", gap: 20 }}>
          <div className="sticky-quote">
            <h4>How it&apos;s used</h4>
            <p className="quote">“{slang.example}”</p>
          </div>
          {slang.origin && (
            <div className="panel">
              <h4>Where it comes from</h4>
              <p>{slang.origin}</p>
            </div>
          )}
        </div>

        <div className="panel">
          <h4>Details</h4>
          <ul className="meta-list">
            <li>
              <span>Views</span>
              <b>{formatNumber(slang.views)}</b>
            </li>
            <li>
              <span>Submitted by</span>
              <b>
                <span className="avatar">{(author?.username ?? "?")[0].toUpperCase()}</span>
                {author ? author.username : "unknown"}
                {currentUser?.id === author?.id ? " (you)" : ""}
              </b>
            </li>
            <li>
              <span>Added</span>
              <b>{timeAgo(slang.createdAt)}</b>
            </li>
            <li>
              <span>Status</span>
              <span className="verified">✓ Checked by an admin</span>
            </li>
          </ul>
          {!currentUser && (
            <Link href="/submit" className="btn btn-ink btn-sm" style={{ marginTop: 18 }}>
              Know a better one? Submit it
            </Link>
          )}
        </div>
      </div>

      <div className="ad-wrap" data-ad-zone="word:below-details">
        <AdSlot zone="word:below-details" />
      </div>

      {related.length > 0 && (
        <div style={{ marginTop: 44 }}>
          <h2 style={{ fontSize: "2rem", marginBottom: 16 }}>
            {explicitRelated.length > 0 ? "Related words" : `More in ${slang.category}`}
          </h2>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {related.map((r) => (
              <Link key={r.id} href={`/word/${r.slug}`} className="chip">
                {r.word}
              </Link>
            ))}
          </div>
        </div>
      )}

      {sorted.length > 2 && (
        <div className="neighbors">
          <Link href={`/word/${prev.slug}`} className="card neighbor">
            <small>← Previous</small>
            <b>{prev.word}</b>
          </Link>
          <Link href={`/word/${next.slug}`} className="card neighbor next">
            <small>Next →</small>
            <b>{next.word}</b>
          </Link>
        </div>
      )}
    </div>
  );
}
