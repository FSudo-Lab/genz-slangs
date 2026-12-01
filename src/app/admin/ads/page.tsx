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
  reloadKey: number;
  onDrop: (zoneKey: string) => void;
  onRemove: (zoneKey: string) => void;
}

function PagePreview({ page, wordSlug, adPlacements, ads, dragId, reloadKey, onDrop, onRemove }: PagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [overlayZones, setOverlayZones] = useState<OverlayZone[]>([]);
  const [iframeNaturalHeight, setIframeNaturalHeight] = useState(1200);
  const [scale, setScale] = useState(0.5);
  const [isDragOver, setIsDragOver] = useState(false);
  const [nearestZone, setNearestZone] = useState<OverlayZone | null>(null);

  const pageUrls: Record<PageId, string> = {
    home: "/",
    archive: "/archive",
    word: wordSlug ? `/word/${wordSlug}` : "/archive",
  };

  const measure = useCallback(() => {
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
      } catch {
        /* cross-origin safety */
      }
    }, 900);
  }, [page]);

  useEffect(() => {
    setOverlayZones([]);
  }, [page, reloadKey]);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(true);
      if (!containerRef.current || overlayZones.length === 0) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      let nearest: OverlayZone | null = null;
      let minDist = Infinity;
      for (const z of overlayZones) {
        const dist = Math.abs(relY - (z.top + z.height / 2));
        if (dist < minDist) { minDist = dist; nearest = z; }
      }
      setNearestZone(nearest);
    },
    [overlayZones],
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
      setNearestZone(null);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (nearestZone) onDrop(nearestZone.key);
      setNearestZone(null);
    },
    [nearestZone, onDrop],
  );

  return (
    <div
      ref={containerRef}
      className={`iframe-preview-wrap${isDragOver && dragId ? " preview-dragover" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <iframe
        key={reloadKey}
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

      <div className="iframe-overlay" style={{ height: iframeNaturalHeight * scale }}>
        {overlayZones.length === 0 && (
          <div className="iframe-loading">Loading preview…</div>
        )}

        {/* Snap indicator while dragging */}
        {isDragOver && dragId && nearestZone && (
          <div className="snap-indicator" style={{ top: nearestZone.top + nearestZone.height / 2 }}>
            <span className={`snap-indicator__label snap-label--${nearestZone.risk}`}>
              {nearestZone.label}
            </span>
          </div>
        )}

        {/* Floating placed-ad badges */}
        {overlayZones.map((z) => {
          const placedId = adPlacements[z.key];
          const placedAd = placedId ? ads.find((a) => a.id === placedId) : null;
          if (!placedAd) return null;
          return (
            <div
              key={z.key}
              className={`placed-badge${!placedAd.active ? " placed-badge--paused" : ""}`}
              style={{ top: z.top + 4 }}
            >
              <span>📌</span>
              <span className="placed-badge__name">{placedAd.name}</span>
              <span className="placed-badge__size">{placedAd.size}</span>
              {!placedAd.active && <span className="placed-badge__paused">Paused</span>}
              <button className="placed-badge__remove" onClick={() => onRemove(z.key)} title="Remove ad">✕</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminAdsPage() {
  const router = useRouter();
  const {
    ready, currentUser, approved, ads, adPlacements,
    createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone,
  } = useStore();

  const [page, setPage] = useState<PageId>("home");
  const [newName, setNewName] = useState("");
  const [newSize, setNewSize] = useState<AdSize>("leaderboard");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSize, setEditSize] = useState<AdSize>("leaderboard");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dangerId, setDangerId] = useState<string | null>(null);
  const [dangerZone, setDangerZone] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (ready && (!currentUser || currentUser.role !== "admin")) router.replace("/admin");
  }, [ready, currentUser, router]);

  if (!ready) return <div className="loading"><div className="spinner" /></div>;
  if (!currentUser || currentUser.role !== "admin") return null;

  const wordSlug = approved[0]?.slug ?? "";

  const pushToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  };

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
    setReloadKey((k) => k + 1);
    setDragId(null);
    if (zone?.risk === "caution") {
      pushToast(`⚠️ "${zone.label}" is near important content — double-check it looks good.`);
    }
  };

  const handleRemove = (zoneKey: string) => {
    removeAdFromZone(zoneKey);
    setReloadKey((k) => k + 1);
  };

  const confirmDanger = () => {
    if (dangerId && dangerZone) {
      placeAd(dangerZone, dangerId);
      setReloadKey((k) => k + 1);
    }
    setDangerId(null);
    setDangerZone(null);
    setDragId(null);
  };

  return (
    <div className="container section ad-manager">
      <div className="am-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Ad Manager</h1>
          <p className="lead">Drag an ad from the library and drop it anywhere on the page preview.</p>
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
                      <button className="am-btn-icon am-btn-icon--danger" title="Remove" onClick={() => handleRemove(zoneKey)}>✕</button>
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
            reloadKey={reloadKey}
            onDrop={handleDrop}
            onRemove={handleRemove}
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

      {/* Caution toast */}
      {toast && (
        <div className="am-toast">{toast}</div>
      )}
    </div>
  );
}
