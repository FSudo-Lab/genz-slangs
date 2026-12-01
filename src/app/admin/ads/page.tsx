"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { Ad, AdSize } from "@/lib/types";
import { AD_ZONES, getZone } from "@/lib/adZones";
import type { PageId } from "@/lib/adZones";

const SIZE_OPTS: AdSize[] = ["leaderboard", "rectangle", "banner"];
const PAGES: { id: PageId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "archive", label: "Archive" },
  { id: "word", label: "Word" },
];

interface OverlayZone {
  key: string;
  top: number;
  height: number;
  risk: "safe" | "caution" | "danger";
  label: string;
}

interface PagePreviewProps {
  page: PageId;
  wordSlug: string;
  adPlacements: Record<string, string>;
  ads: Ad[];
  dragId: string | null;
  onDrop: (zoneKey: string) => void;
}

function PagePreview({ page, wordSlug, adPlacements, ads, dragId, onDrop }: PagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [overlayZones, setOverlayZones] = useState<OverlayZone[]>([]);
  const [iframeNaturalHeight, setIframeNaturalHeight] = useState(1200);
  const [scale, setScale] = useState(0.5);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [measured, setMeasured] = useState(false);

  const pageUrls: Record<PageId, string> = {
    home: "/",
    archive: "/archive",
    word: wordSlug ? `/word/${wordSlug}` : "/archive",
  };

  const measure = useCallback(() => {
    // Give Next.js time to hydrate before measuring
    setTimeout(() => {
      const iframe = iframeRef.current;
      const container = containerRef.current;
      if (!iframe || !container) return;
      try {
        const doc = iframe.contentDocument;
        if (!doc || !doc.body) return;
        const pageW = Math.max(doc.documentElement.scrollWidth, 1);
        const pageH = doc.documentElement.scrollHeight;
        const containerW = container.clientWidth || 600;
        const s = containerW / pageW;
        setScale(s);
        setIframeNaturalHeight(pageH);

        const pageZones = AD_ZONES.filter((z) => z.page === page);
        const result: OverlayZone[] = [];
        for (const zone of pageZones) {
          const el = doc.querySelector(`[data-ad-zone="${zone.key}"]`);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const scrollTop = iframe.contentWindow?.scrollY ?? 0;
          result.push({
            key: zone.key,
            top: (rect.top + scrollTop) * s,
            height: Math.max(rect.height, 60) * s,
            risk: zone.risk,
            label: zone.label,
          });
        }
        setOverlayZones(result);
        setMeasured(true);
      } catch {
        /* cross-origin safety — shouldn't happen on same origin */
      }
    }, 900);
  }, [page]);

  // Re-measure when page changes
  useEffect(() => {
    setMeasured(false);
    setOverlayZones([]);
  }, [page]);

  return (
    <div ref={containerRef} className="iframe-preview-wrap">
      <iframe
        ref={iframeRef}
        src={pageUrls[page]}
        title={`${page} page preview`}
        className="page-iframe"
        style={{
          width: "1280px",
          height: iframeNaturalHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          pointerEvents: "none",
          border: "none",
          display: "block",
        }}
        onLoad={measure}
      />

      {/* Overlay drop zones — positioned on top of the scaled iframe */}
      <div
        className="iframe-overlay"
        style={{ height: iframeNaturalHeight * scale }}
      >
        {!measured && (
          <div className="iframe-loading">Loading preview…</div>
        )}
        {overlayZones.map((z) => {
          const placedId = adPlacements[z.key];
          const placedAd = placedId ? ads.find((a) => a.id === placedId) : null;
          const isDragOver = dragOver === z.key;
          return (
            <div
              key={z.key}
              className={`overlay-zone overlay-zone--${z.risk}${isDragOver ? " drag-over" : ""}${placedAd ? " has-ad" : ""}`}
              style={{ top: z.top, minHeight: Math.max(z.height, 56) }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(z.key); }}
              onDragLeave={() => setDragOver(null)}
              onDrop={() => { setDragOver(null); onDrop(z.key); }}
            >
              <div className="overlay-zone__inner">
                <div className="overlay-zone__meta">
                  <span className={`wf-risk wf-risk--${z.risk}`}>{z.risk}</span>
                  <span className="overlay-zone__label">{z.label}</span>
                </div>
                {placedAd ? (
                  <div className={`overlay-placed${!placedAd.active ? " overlay-placed--paused" : ""}`}>
                    <span>📌 {placedAd.name}</span>
                    <span className="overlay-placed__size">{placedAd.size}</span>
                    {!placedAd.active && <span className="wf-paused-badge">Paused</span>}
                  </div>
                ) : isDragOver && dragId ? (
                  <div className="overlay-drop-hint active">Drop to place here</div>
                ) : dragId ? (
                  <div className="overlay-drop-hint">Drop here</div>
                ) : (
                  <div className="overlay-empty">No ad placed</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminAdsPage() {
  const router = useRouter();
  const { ready, currentUser, approved, ads, adPlacements, createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone } = useStore();

  const [page, setPage] = useState<PageId>("home");
  const [newName, setNewName] = useState("");
  const [newSize, setNewSize] = useState<AdSize>("leaderboard");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSize, setEditSize] = useState<AdSize>("leaderboard");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dangerId, setDangerId] = useState<string | null>(null);
  const [dangerZone, setDangerZone] = useState<string | null>(null);

  useEffect(() => {
    if (ready && (!currentUser || currentUser.role !== "admin")) router.replace("/admin");
  }, [ready, currentUser, router]);

  if (!ready) return <div className="loading"><div className="spinner" /></div>;
  if (!currentUser || currentUser.role !== "admin") return null;

  // Pick the first approved word for the word page preview
  const wordSlug = approved[0]?.slug ?? "";

  const handleCreate = () => {
    if (!newName.trim()) return;
    createAd(newName, newSize);
    setNewName("");
    setNewSize("leaderboard");
  };

  const handleEdit = (id: string) => {
    const ad = ads.find((a) => a.id === id);
    if (!ad) return;
    setEditId(id);
    setEditName(ad.name);
    setEditSize(ad.size);
  };

  const handleEditSave = () => {
    if (!editId) return;
    updateAd(editId, { name: editName.trim(), size: editSize });
    setEditId(null);
  };

  const handleDrop = (zoneKey: string) => {
    if (!dragId) return;
    const zone = getZone(zoneKey);
    if (zone?.risk === "danger") {
      setDangerId(dragId);
      setDangerZone(zoneKey);
      return;
    }
    placeAd(zoneKey, dragId);
    setDragId(null);
  };

  const confirmDanger = () => {
    if (dangerId && dangerZone) placeAd(dangerZone, dangerId);
    setDangerId(null);
    setDangerZone(null);
    setDragId(null);
  };

  return (
    <div className="container section ad-manager">
      <div className="am-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Ad Manager</h1>
          <p className="lead">Drag an ad from the library onto a highlighted zone in the page preview.</p>
        </div>
      </div>

      <div className="am-layout">
        {/* LEFT: Ad Library */}
        <aside className="ad-library">
          <h2 className="am-section-title">Ad Library</h2>

          <div className="am-create">
            <input
              className="am-input"
              placeholder="Ad name…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <select className="am-select" value={newSize} onChange={(e) => setNewSize(e.target.value as AdSize)}>
              {SIZE_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={!newName.trim()}>
              + Add
            </button>
          </div>

          {ads.length === 0 && (
            <p className="am-empty">No ads yet. Create one above and drag it onto the page preview.</p>
          )}

          <ul className="ad-list">
            {ads.map((ad) => (
              <li
                key={ad.id}
                className={`ad-card${!ad.active ? " ad-card--paused" : ""}${dragId === ad.id ? " ad-card--dragging" : ""}`}
                draggable
                onDragStart={() => setDragId(ad.id)}
                onDragEnd={() => { if (!dangerZone) setDragId(null); }}
              >
                {editId === ad.id ? (
                  <div className="ad-card__edit">
                    <input
                      className="am-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleEditSave(); if (e.key === "Escape") setEditId(null); }}
                      autoFocus
                    />
                    <select className="am-select" value={editSize} onChange={(e) => setEditSize(e.target.value as AdSize)}>
                      {SIZE_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn btn-primary btn-sm" onClick={handleEditSave}>Save</button>
                      <button className="btn btn-line btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="ad-card__info">
                      <span className="ad-card__drag">⠿</span>
                      <div>
                        <b className="ad-card__name">{ad.name}</b>
                        <span className="ad-card__meta">{ad.size} · {ad.active ? "Active" : "Paused"}</span>
                      </div>
                    </div>
                    <div className="ad-card__actions">
                      <button className="am-btn-icon" title="Edit" onClick={() => handleEdit(ad.id)}>✏️</button>
                      <button
                        className={`am-btn-icon${ad.active ? "" : " am-btn-icon--muted"}`}
                        title={ad.active ? "Pause" : "Activate"}
                        onClick={() => toggleAd(ad.id)}
                      >
                        {ad.active ? "⏸" : "▶️"}
                      </button>
                      <button className="am-btn-icon am-btn-icon--danger" title="Delete" onClick={() => deleteAd(ad.id)}>🗑</button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>

          {/* Zone list for remove actions */}
          {Object.keys(adPlacements).length > 0 && (
            <div style={{ marginTop: 24 }}>
              <h3 className="am-section-title" style={{ fontSize: "0.9rem" }}>Placed ads</h3>
              <ul className="ad-list">
                {Object.entries(adPlacements).map(([zoneKey, adId]) => {
                  const ad = ads.find((a) => a.id === adId);
                  const zone = getZone(zoneKey);
                  if (!ad || !zone) return null;
                  return (
                    <li key={zoneKey} className="ad-card" style={{ cursor: "default" }}>
                      <div className="ad-card__info">
                        <div>
                          <b className="ad-card__name" style={{ fontSize: "0.8rem" }}>{zone.label}</b>
                          <span className="ad-card__meta">{ad.name}</span>
                        </div>
                      </div>
                      <button className="am-btn-icon am-btn-icon--danger" title="Remove" onClick={() => removeAdFromZone(zoneKey)}>✕</button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>

        {/* RIGHT: Real page iframe preview */}
        <div className="page-preview-panel">
          <div className="am-tabs">
            {PAGES.map((p) => (
              <button key={p.id} className={`am-tab${page === p.id ? " am-tab--active" : ""}`} onClick={() => setPage(p.id)}>
                {p.label}
              </button>
            ))}
          </div>

          <PagePreview
            page={page}
            wordSlug={wordSlug}
            adPlacements={adPlacements}
            ads={ads}
            dragId={dragId}
            onDrop={handleDrop}
          />
        </div>
      </div>

      {/* Danger confirmation modal */}
      {dangerId && dangerZone && (
        <div className="am-modal-bg" onClick={() => { setDangerId(null); setDangerZone(null); setDragId(null); }}>
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <h2>⚠️ High disruption risk</h2>
            <p>{getZone(dangerZone)?.note}</p>
            <p>Placing an ad here may push important content below the fold or hurt SEO. Are you sure?</p>
            <div className="am-modal-actions">
              <button className="btn btn-primary" onClick={confirmDanger}>Place anyway</button>
              <button className="btn btn-line" onClick={() => { setDangerId(null); setDangerZone(null); setDragId(null); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
