"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import type { Slang } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

function Highlight({ text, q }: { text: string; q?: string }) {
  const term = q?.trim();
  if (!term) return <>{text}</>;
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase();
}

/**
 * `showViews` is for the author's own published words (My words → Approved): the view count
 * moves into the footer in large type instead of the "Submitted by" line.
 */
export default function SlangCard({ slang, q, showViews = false }: { slang: Slang; q?: string; showViews?: boolean }) {
  const { getUser } = useStore();
  const author = getUser(slang.authorId);
  const dateLabel = formatShortDate(slang.createdAt);

  return (
    <Link href={`/word/${slang.slug}`} className="dict-card">
      <div className="dc-meta">
        <span className="dc-cat">{slang.category}</span>
        <span className="dc-views">
          {showViews ? dateLabel : <>{dateLabel ? `${dateLabel} · ` : ""}{formatNumber(slang.views)} views</>}
        </span>
      </div>
      <h3 className="dc-word">
        <Highlight text={slang.word} q={q} />
      </h3>
      <p className="dc-def">{slang.meaning}</p>
      {slang.example && (
        <div className="dc-quote">
          <p>“{slang.example}”</p>
        </div>
      )}
      <div className="dc-foot">
        {showViews ? (
          <span className="dc-viewcount" title={`${slang.views.toLocaleString("en")} views`}>
            <b>{formatNumber(slang.views)}</b> {slang.views === 1 ? "view" : "views"}
          </span>
        ) : (
          <span className="dc-author">
            {author ? `Submitted by @${author.username}` : "Community entry"}
          </span>
        )}
        <span className="dc-cta">
          See how it&apos;s used →
        </span>
      </div>
    </Link>
  );
}
