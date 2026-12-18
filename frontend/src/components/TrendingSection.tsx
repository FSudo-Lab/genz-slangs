"use client";

import Link from "next/link";
import { Sk } from "@/components/Skeletons";
import { useStore } from "@/lib/store";
import type { Slang } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

const rank = (n: number) => String(n).padStart(2, "0");
const viewsLabel = (n: number) => `${formatNumber(n)} ${n === 1 ? "view" : "views"}`;

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase();
}

/** #1: the full entry, with rank, views, word, category, meaning, example and contributor. */
function Featured({ slang }: { slang: Slang }) {
  const { getUser } = useStore();
  const author = getUser(slang.authorId);
  const date = shortDate(slang.createdAt);
  return (
    <Link href={`/word/${slang.slug}`} className="trend-feature">
      <div className="trend-feature-head">
        <span className="trend-feature-rank">01 · Most viewed</span>
        <span className="trend-feature-stats">
          {date ? `${date} · ` : ""}
          {viewsLabel(slang.views)}
        </span>
      </div>
      <h3 className="trend-feature-word">{slang.word}</h3>
      <span className="trend-cat">{slang.category}</span>
      <p className="trend-feature-meaning">{slang.meaning}</p>
      {slang.example && (
        <div className="trend-feature-example">
          <span className="trend-feature-label">Example usage</span>
          <p>“{slang.example}”</p>
        </div>
      )}
      <div className="trend-feature-foot">
        <span className="trend-feature-author">{author ? `By @${author.username}` : "Community entry"}</span>
        <span className="trend-go">See how it&apos;s used →</span>
      </div>
    </Link>
  );
}

/** #2 to #6: one line each, with rank, word, category, short meaning and views. */
function Row({ slang, n }: { slang: Slang; n: number }) {
  return (
    <li>
      <Link href={`/word/${slang.slug}`} className="trend-row">
        <span className="trend-row-rank">{rank(n)}</span>
        <span className="trend-row-main">
          <span className="trend-row-title">
            <b>{slang.word}</b>
            <span className="trend-cat">{slang.category}</span>
          </span>
          <span className="trend-row-meaning">{slang.meaning}</span>
        </span>
        <span className="trend-row-views">{viewsLabel(slang.views)} →</span>
      </Link>
    </li>
  );
}

/** Home "Trending right now": the most viewed word featured, the next five listed beside it. */
export default function TrendingSection({ words }: { words: Slang[] }) {
  const [first, ...rest] = words;
  if (!first) return null;
  return (
    <div className="trend">
      <Featured slang={first} />
      {rest.length > 0 && (
        <ol className="trend-list" aria-label="More trending words">
          {rest.map((s, i) => (
            <Row key={s.id} slang={s} n={i + 2} />
          ))}
        </ol>
      )}
    </div>
  );
}

export function TrendingSkeleton() {
  return (
    <div className="trend" role="status" aria-busy="true" aria-label="Loading trending words">
      <div className="trend-feature">
        <div className="trend-feature-head">
          <Sk w={110} h={10} />
          <Sk w={100} h={10} />
        </div>
        <Sk w="55%" h={34} style={{ marginTop: 18 }} />
        <Sk w={90} h={10} style={{ marginTop: 10 }} />
        <Sk h={14} style={{ marginTop: 16 }} />
        <Sk w="80%" h={14} style={{ marginTop: 8 }} />
        <Sk h={58} style={{ marginTop: 16 }} />
      </div>
      <ol className="trend-list">
        {Array.from({ length: 5 }).map((_, i) => (
          <li key={i}>
            <div className="trend-row">
              <Sk w={18} h={12} />
              <span className="trend-row-main">
                <Sk w="35%" h={14} />
                <Sk w="85%" h={11} style={{ marginTop: 8 }} />
              </span>
              <Sk w={64} h={10} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
