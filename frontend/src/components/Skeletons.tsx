import type { CSSProperties } from "react";

/** Base editorial skeleton block matching the Login page (.auth .sk) shimmer. */
export function Sk({
  w = "100%",
  h = 14,
  className = "",
  style,
}: {
  w?: number | string;
  h?: number | string;
  className?: string;
  style?: CSSProperties;
}) {
  return <span className={`sk ${className}`} style={{ width: w, height: h, ...style }} aria-hidden="true" />;
}

/** Single Archive / Trending dictionary card placeholder. */
export function DictCardSkeleton() {
  return (
    <div className="dict-card sk-card" aria-hidden="true">
      <div className="dc-meta">
        <Sk w={84} h={12} />
        <Sk w={96} h={12} />
      </div>
      <Sk w="52%" h={28} style={{ marginTop: 14 }} />
      <div className="sk-stack" style={{ marginTop: 10, gap: 7 }}>
        <Sk w="100%" h={13} />
        <Sk w="82%" h={13} />
      </div>
      <div className="dc-example" style={{ marginTop: 14 }}>
        <Sk w="88%" h={13} />
      </div>
      <div className="dc-foot">
        <Sk w={108} h={11} />
        <Sk w={104} h={11} />
      </div>
    </div>
  );
}

/** Archive word cards grid placeholder (also used as Archive Suspense fallback). */
export function ArchiveCardsSkeleton({ cols = 2, count = 6 }: { cols?: 2 | 3; count?: number }) {
  return (
    <div className={`dict-grid ${cols === 3 ? "cols-3" : ""}`} role="status" aria-busy="true" aria-label="Loading archive words">
      {Array.from({ length: count }).map((_, i) => (
        <DictCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Full Archive page skeleton (for Suspense fallback). */
export function ArchivePageSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading archive">
      <Sk w={240} h={42} style={{ marginBottom: 12 }} />
      <Sk w="min(520px, 90%)" h={16} style={{ marginBottom: 24 }} />
      <div className="sk-row" style={{ marginBottom: 18 }}>
        <Sk w="min(520px, 100%)" h={46} style={{ flex: "1 1 260px" }} />
        <Sk w={210} h={46} />
        <Sk w={120} h={46} />
      </div>
      <ArchiveCardsSkeleton cols={2} count={6} />
    </div>
  );
}

/** Word Details page skeleton: back link, category, big word, meaning, actions, example/meta, related words. */
export function WordDetailSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading word details">
      <Sk w={118} h={36} style={{ marginBottom: 24 }} />

      <div className="word-hero">
        <Sk w={132} h={20} />
        <Sk w="min(360px, 78%)" h={76} style={{ margin: "16px 0 20px" }} />
        <div className="sk-stack" style={{ maxWidth: 540, gap: 8 }}>
          <Sk w="100%" h={18} />
          <Sk w="76%" h={18} />
        </div>
        <div className="actions">
          <Sk w={104} h={36} />
          <Sk w={138} h={36} />
          <Sk w={104} h={36} />
          <Sk w={124} h={36} />
        </div>
      </div>

      <div className="detail-grid">
        <div className="sticky-quote sk-stack">
          <Sk w={110} h={11} />
          <Sk w="94%" h={20} />
          <Sk w="68%" h={20} />
        </div>
        <div className="panel sk-stack" style={{ gap: 14 }}>
          <div className="sk-between">
            <Sk w={84} h={13} />
            <Sk w={110} h={13} />
          </div>
          <div className="sk-between">
            <Sk w={64} h={13} />
            <Sk w={90} h={13} />
          </div>
          <div className="sk-between">
            <Sk w={74} h={13} />
            <Sk w={86} h={13} />
          </div>
          <div className="sk-between">
            <Sk w={58} h={13} />
            <Sk w={96} h={20} />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <Sk w={140} h={12} style={{ marginBottom: 14 }} />
        <div className="sk-row">
          <Sk w={92} h={34} />
          <Sk w={110} h={34} />
          <Sk w={84} h={34} />
          <Sk w={104} h={34} />
        </div>
      </div>
    </div>
  );
}

/** Top 10 leaderboard skeleton: top 3 podium cards + rows 4–10. */
export function LeaderboardContentSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading Top 10 contributors">
      <div className="podium">
        {[1, 2, 3].map((place) => (
          <div key={place} className={`pod p${place} sk-card`} aria-hidden="true">
            <Sk w={24} h={14} />
            <Sk w={28} h={28} />
            <Sk w="60%" h={16} />
            <Sk w={82} h={28} />
            <Sk w={64} h={11} />
            <Sk w={54} h={11} />
          </div>
        ))}
      </div>
      <div className="lb-list">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="lb-row" aria-hidden="true">
            <Sk w={20} h={16} />
            <span className="lb-name">
              <Sk w={28} h={28} />
              <Sk w={128} h={15} />
            </span>
            <span className="lb-score" style={{ display: "grid", justifyItems: "end", gap: 4 }}>
              <Sk w={64} h={16} />
              <Sk w={96} h={10} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Submission / Word list item skeleton used in My Words, Review Queue, and Word Library. */
function SubmissionRowSkeleton({ withActions = true }: { withActions?: boolean }) {
  return (
    <div className="sk-sub-item" aria-hidden="true">
      <div className="sk-between">
        <Sk w={180} h={24} />
        <Sk w={84} h={22} />
      </div>
      <Sk w="92%" h={14} />
      <Sk w="68%" h={14} />
      <Sk w={220} h={11} />
      {withActions && (
        <div className="sk-row" style={{ marginTop: 4 }}>
          <Sk w={76} h={34} />
          <Sk w={76} h={34} />
          <Sk w={84} h={34} />
        </div>
      )}
    </div>
  );
}

/** My Words skeleton: title + views summary, search bar, filter pills, and word list. */
export function MyWordsSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading your words">
      <div className="section-head">
        <div className="sk-stack" style={{ gap: 8 }}>
          <Sk w={190} h={38} />
          <Sk w={270} h={16} />
        </div>
      </div>

      <Sk w="min(560px, 100%)" h={50} style={{ marginBottom: 18 }} />

      <div className="filters" style={{ paddingBottom: 10 }}>
        <Sk w={64} h={22} />
        <Sk w={92} h={22} />
        <Sk w={88} h={22} />
        <Sk w={84} h={22} />
      </div>

      <div className="sub-list">
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
      </div>
    </div>
  );
}

/** Add Slang (/submit) skeleton: submission form + live preview sidebar. */
export function SubmitPageSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading submission form">
      <Sk w={250} h={42} style={{ marginBottom: 10 }} />
      <Sk w="min(540px, 92%)" h={16} style={{ marginBottom: 32 }} />

      <div className="submit-grid">
        <div className="form-card">
          <div className="form">
            <div className="sk-form-field">
              <Sk w={120} h={11} />
              <Sk w="100%" h={44} />
            </div>
            <div className="sk-form-field">
              <Sk w={140} h={11} />
              <Sk w="100%" h={104} />
            </div>
            <div className="sk-form-field">
              <Sk w={132} h={11} />
              <Sk w="100%" h={44} />
            </div>
            <div className="sk-form-field">
              <Sk w={176} h={11} />
              <Sk w="100%" h={44} />
            </div>
            <div className="sk-form-field">
              <Sk w={90} h={11} />
              <div className="sk-row">
                <Sk w={92} h={36} />
                <Sk w={84} h={36} />
                <Sk w={102} h={36} />
                <Sk w={88} h={36} />
                <Sk w={108} h={36} />
              </div>
            </div>
            <Sk w={180} h={44} style={{ marginTop: 4 }} />
          </div>
        </div>

        <aside className="submit-side">
          <div>
            <Sk w={96} h={11} style={{ marginBottom: 8 }} />
            <div className="card preview sk-card">
              <Sk w={78} h={12} />
              <Sk w="60%" h={36} />
              <Sk w="95%" h={14} />
              <Sk w="75%" h={14} />
              <div className="card-foot">
                <Sk w={96} h={12} />
                <Sk w={76} h={20} />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Change Password (3 fields) & Reset Password (2 fields) skeleton. */
export function PasswordFormSkeleton({ fields = 3, wrapped = true }: { fields?: 2 | 3; wrapped?: boolean }) {
  const inner = (
    <div className="sk-stack" style={{ gap: 18 }} role="status" aria-busy="true" aria-label="Loading password form">
      <div className="sk-stack" style={{ gap: 8 }}>
        <Sk w="62%" h={32} />
        <Sk w="86%" h={15} />
      </div>
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="sk-form-field">
          <Sk w={i === 0 ? 136 : i === 1 ? 112 : 148} h={11} />
          <Sk w="100%" h={44} />
        </div>
      ))}
      <div className="form-actions">
        <Sk w={164} h={44} />
        <Sk w={96} h={44} />
      </div>
    </div>
  );

  if (!wrapped) return inner;
  return (
    <div className="container section pw-page">
      <div className="form-card pw-card">{inner}</div>
    </div>
  );
}

/** Review Queue (Admin /admin) skeleton: header, summary pills, tabs, search, submission list. */
export function ReviewQueueSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading review queue">
      <Sk w={240} h={42} style={{ marginBottom: 10 }} />
      <Sk w="min(520px, 92%)" h={16} style={{ marginBottom: 24 }} />

      <div className="summary-row">
        <span className="summary-pill"><Sk w={96} h={16} /></span>
        <span className="summary-pill"><Sk w={104} h={16} /></span>
        <span className="summary-pill"><Sk w={96} h={16} /></span>
      </div>

      <div className="filters" style={{ paddingBottom: 10 }}>
        <Sk w={86} h={22} />
        <Sk w={96} h={22} />
        <Sk w={88} h={22} />
      </div>

      <Sk w="min(560px, 100%)" h={50} style={{ marginBottom: 18 }} />

      <div className="sub-list">
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
      </div>
    </div>
  );
}

/** Word Library (Admin /admin/library) skeleton: title, counts, tabs, search/filter bar, word list. */
export function WordLibrarySkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading Word Library">
      <Sk w={240} h={42} style={{ marginBottom: 10 }} />
      <Sk w="min(560px, 92%)" h={16} style={{ marginBottom: 24 }} />

      <div className="summary-row">
        <span className="summary-pill"><Sk w={104} h={16} /></span>
        <span className="summary-pill"><Sk w={104} h={16} /></span>
      </div>

      <div className="filters" style={{ paddingBottom: 10 }}>
        <Sk w={84} h={22} />
        <Sk w={108} h={22} />
      </div>

      <Sk w="min(560px, 100%)" h={50} style={{ marginBottom: 16 }} />

      <div className="sk-row" style={{ marginBottom: 18 }}>
        <Sk w={64} h={28} />
        <Sk w={96} h={28} />
        <Sk w={84} h={28} />
        <Sk w={92} h={28} />
        <Sk w={78} h={28} />
      </div>

      <div className="sub-list">
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
        <SubmissionRowSkeleton />
      </div>
    </div>
  );
}

/** Ads Manager (Admin /admin/ads) skeleton: header + 3-column workspace (ad library, page preview, settings panel). */
export function AdsManagerSkeleton() {
  return (
    <div className="ad-manager" role="status" aria-busy="true" aria-label="Loading Ads Manager">
      <div className="am-header">
        <div className="sk-stack" style={{ gap: 8 }}>
          <Sk w={220} h={36} />
          <Sk w="min(540px, 85vw)" h={15} />
        </div>
        <div className="am-header-actions">
          <Sk w={132} h={40} />
          <Sk w={156} h={40} />
        </div>
      </div>

      <div className="am-workspace">
        {/* Left: Ad Library */}
        <div className="sk-am-col">
          <div className="sk-between">
            <Sk w={104} h={14} />
            <Sk w={84} h={32} />
          </div>
          <Sk w="100%" h={38} />
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ padding: 12, border: "1px solid var(--line)", background: "var(--paper)", display: "grid", gap: 8 }}>
              <div className="sk-between">
                <Sk w="58%" h={14} />
                <Sk w={44} h={18} />
              </div>
              <Sk w="78%" h={11} />
            </div>
          ))}
        </div>

        {/* Center: Page Preview */}
        <div className="sk-am-col">
          <div className="sk-row">
            <Sk w={74} h={32} />
            <Sk w={82} h={32} />
            <Sk w={94} h={32} />
            <Sk w={74} h={32} />
          </div>
          <div className="sk-am-preview">
            <Sk w="100%" h={34} />
            <Sk w="72%" h={44} />
            <Sk w="100%" h={92} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sk w="100%" h={110} />
              <Sk w="100%" h={110} />
            </div>
          </div>
        </div>

        {/* Right: Settings / Inspector Panel */}
        <div className="sk-am-col">
          <Sk w={128} h={14} />
          <div className="sk-form-field">
            <Sk w={88} h={11} />
            <Sk w="100%" h={38} />
          </div>
          <div className="sk-form-field">
            <Sk w={104} h={11} />
            <Sk w="100%" h={38} />
          </div>
          <div className="sk-form-field">
            <Sk w={96} h={11} />
            <Sk w="100%" h={84} />
          </div>
          <Sk w="100%" h={40} />
        </div>
      </div>
    </div>
  );
}

/** Generic fallback skeleton if a Guard doesn't pass a page-specific fallback. */
export function PageFallbackSkeleton() {
  return (
    <div className="container section" style={{ paddingTop: 20 }} role="status" aria-busy="true" aria-label="Loading page">
      <Sk w={240} h={40} style={{ marginBottom: 12 }} />
      <Sk w="min(520px, 90%)" h={16} style={{ marginBottom: 24 }} />
      <div className="sk-stack" style={{ gap: 14 }}>
        <Sk w="100%" h={96} />
        <Sk w="100%" h={96} />
      </div>
    </div>
  );
}
