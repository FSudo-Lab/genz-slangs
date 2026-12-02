"use client";

import Link from "next/link";
import { useMemo } from "react";
import AdSlot from "@/components/AdSlot";
import CountUp from "@/components/CountUp";
import SearchBox from "@/components/SearchBox";
import SlangCard from "@/components/SlangCard";
import WordField from "@/components/WordField";
import { useStore } from "@/lib/store";

export default function HomePage() {
  const { approved, currentUser, topViewed } = useStore();

  const byViews = useMemo(() => [...approved].sort((a, b) => b.views - a.views), [approved]);
  const trending = byViews.slice(0, 6);
  const fieldWords = useMemo(() => byViews.slice(0, 24).map((s) => s.word), [byViews]);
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
        <WordField words={fieldWords} />
        <section className="container hero">
          <div>
            <h1 className="hero-title">
              <span className="line">
                <span>Gen Z slang,</span>
              </span>
              <span className="line">
                <span>explained.</span>
              </span>
            </h1>
            <svg className="squiggle" viewBox="0 0 460 20" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 12 C 40 2, 70 22, 110 11 S 180 2, 220 12 S 290 22, 330 11 S 400 3, 440 12" />
            </svg>
            <p className="hero-sub">
              Look up what your feed keeps saying. Every word has a meaning, an example, and an admin check. No account needed to browse.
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
            <div className="hero-stats">
              <div>
                <CountUp value={approved.length} />
                verified words
              </div>
              <div>
                <CountUp value={totalViews} />
                total views
              </div>
              <div>
                <CountUp value={contributors} />
                contributors
              </div>
            </div>
          </div>

          {wotd && (
            <Link href={`/word/${wotd.slug}`} className="wotd">
              <small>Word of the day</small>
              <h3>{wotd.word}</h3>
              <p>{wotd.meaning}</p>
              <span className="go">
                See how it&apos;s used <span>→</span>
              </span>
            </Link>
          )}
        </section>
      </div>

      <div className="ad-wrap" data-ad-zone="home:hero-bottom">
        <AdSlot zone="home:hero-bottom" />
      </div>

      <section className="container section">
        <div className="section-head">
          <h2>Trending right now</h2>
          <Link href="/archive" className="btn btn-line btn-sm">
            See all {approved.length} words
          </Link>
        </div>
        <div className="grid">
          {trending.map((s) => (
            <SlangCard key={s.id} slang={s} />
          ))}
        </div>
      </section>

      <div className="container ad-wrap" data-ad-zone="home:after-trending">
        <AdSlot zone="home:after-trending" />
      </div>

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

      <div className="container ad-wrap" data-ad-zone="home:after-steps">
        <AdSlot zone="home:after-steps" />
      </div>

      <section className="container section">
        <div className="section-head">
          <h2>Top contributors</h2>
          <Link href="/leaderboard" className="btn btn-line btn-sm">
            Full Top 10
          </Link>
        </div>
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
      </section>

      <div className="container ad-wrap" data-ad-zone="home:above-cta">
        <AdSlot zone="home:above-cta" />
      </div>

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
