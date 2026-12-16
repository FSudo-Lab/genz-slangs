"use client";

import Link from "next/link";
import { useMemo } from "react";
import AdSlot from "@/components/AdSlot";
import CountUp from "@/components/CountUp";
import SearchBox from "@/components/SearchBox";
import { DictCardSkeleton, Sk } from "@/components/Skeletons";
import SlangCard from "@/components/SlangCard";
import { useStore } from "@/lib/store";

export default function HomePage() {
  const { ready, approved, topViewed } = useStore();

  const byViews = useMemo(() => [...approved].sort((a, b) => b.views - a.views), [approved]);
  const trending = byViews.slice(0, 6);
  const totalViews = useMemo(() => approved.reduce((n, s) => n + s.views, 0), [approved]);
  const contributors = useMemo(() => new Set(approved.map((s) => s.authorId)).size, [approved]);

  // Same word all day for everyone.
  const wotd = useMemo(() => {
    if (!approved.length) return null;
    const sorted = [...approved].sort((a, b) => a.slug.localeCompare(b.slug));
    return sorted[Math.floor(Date.now() / 86_400_000) % sorted.length];
  }, [approved]);

  return (
    <>
      <div className="hero-wrap">
        <section className="container hero">
          <div className="hero-main">
            <h1 className="hero-title">
              <span className="line">
                <span>Gen Archives,</span>
              </span>
              <span className="line">
                <span><em>keeping words alive.</em></span>
              </span>
            </h1>
            <p className="hero-sub">
              Gen Archives is a community-built dictionary for modern slang. Search clear meanings and real examples, submit new words for admin review, and track top contributors. No account needed to browse.
            </p>
            <SearchBox />
            <div className="hero-actions">
              <Link href="/archive" className="btn btn-primary">
                Browse all words
              </Link>
              <Link href="/submit" className="btn btn-line">
                Add Slang
              </Link>
            </div>
            <div className="hero-stats" aria-busy={!ready || undefined}>
              <div>
                {ready ? <CountUp value={approved.length} /> : <Sk className="sk-stat-num" />}
                verified words
              </div>
              <div>
                {ready ? <CountUp value={totalViews} /> : <Sk className="sk-stat-num" />}
                total views
              </div>
              <div>
                {ready ? <CountUp value={contributors} /> : <Sk className="sk-stat-num" />}
                contributors
              </div>
            </div>
          </div>

          {!ready ? (
            <div className="hero-aside" role="status" aria-busy="true" aria-label="Loading word of the day">
              <div className="wotd sk-wotd">
                <div className="sk-between">
                  <Sk w={104} h={11} />
                  <Sk w={76} h={11} />
                </div>
                <Sk w="60%" h={32} />
                <Sk w="100%" h={13} />
                <Sk w="82%" h={13} />
                <Sk w={120} h={12} style={{ marginTop: 6 }} />
              </div>
            </div>
          ) : wotd ? (
            <div className="hero-aside">
              <Link href={`/word/${wotd.slug}`} className="wotd">
                <small><span>Word of the day</span><span>{wotd.views.toLocaleString()} views</span></small>
                <h3>{wotd.word}</h3>
                <p>{wotd.meaning}</p>
                <span className="go">
                  See how it&apos;s used <span>→</span>
                </span>
              </Link>
            </div>
          ) : null}
        </section>
      </div>

      <div className="container ad-wrap" data-ad-zone="home:hero-bottom">
        <AdSlot zone="home:hero-bottom" />
      </div>

      <section className="container section">
        <div className="section-head">
          <h2>Trending right now</h2>
          <Link href="/archive" className="btn btn-line btn-sm">
            {ready ? `See all ${approved.length} words` : "See all words"}
          </Link>
        </div>
        {!ready ? (
          <div className="grid" role="status" aria-busy="true" aria-label="Loading trending words">
            {Array.from({ length: 6 }).map((_, i) => (
              <DictCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid">
            {trending.map((s) => (
              <SlangCard key={s.id} slang={s} />
            ))}
          </div>
        )}
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>From a word to the archive</h2>
        </div>
        <div className="steps">
          <div className="step">
            <h3>You submit it</h3>
            <p>Log in, add the word, its meaning, and an example. It takes about a minute.</p>
          </div>
          <div className="step">
            <h3>An admin checks it</h3>
            <p>We make sure it&apos;s real and widely used. If it isn&apos;t ready, you get a reason and can resubmit.</p>
          </div>
          <div className="step">
            <h3>It goes live</h3>
            <p>Approved words show up for everyone, and every view counts toward your Top 10 spot.</p>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>Top contributors</h2>
          <Link href="/leaderboard" className="btn btn-line btn-sm">
            Full Top 10
          </Link>
        </div>
        {!ready ? (
          <div className="lb-list" role="status" aria-busy="true" aria-label="Loading top contributors">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="lb-row" aria-hidden="true">
                <Sk w={18} h={16} />
                <span className="lb-name">
                  <Sk w={28} h={28} />
                  <Sk w={120} h={15} />
                </span>
                <span className="lb-score" style={{ display: "grid", justifyItems: "end", gap: 4 }}>
                  <Sk w={64} h={16} />
                  <Sk w={92} h={10} />
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="lb-list">
            {topViewed.slice(0, 3).map((row, i) => (
              <div key={row.user.id} className="lb-row" style={{ animationDelay: `${i * 80}ms` }}>
                <span className="rank">{i + 1}</span>
                <span className="lb-name">
                  <span className="avatar">{row.user.username[0].toUpperCase()}</span>
                  <span>{row.user.username}</span>
                </span>
                <span className="lb-score">
                  {row.totalViews.toLocaleString()}
                  <small>views on {row.approvedCount} words</small>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="container">
        <div className="cta-band">
          <h2>Know a word we don&apos;t?</h2>
          <p>Submit it. Once an admin approves it, it&apos;s in the archive for everyone to look up.</p>
          <Link href="/submit" className="btn btn-ink">
            Add Slang
          </Link>
        </div>
      </section>
    </>
  );
}
