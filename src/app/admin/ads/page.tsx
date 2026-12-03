"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { Ad, AdSize } from "@/lib/types";
import { AD_ZONES, getZone } from "@/lib/adZones";
import type { PageId } from "@/lib/adZones";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const SIZE_OPTS: AdSize[] = ["leaderboard", "rectangle", "banner"];
const PAGES: { id: PageId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "archive", label: "Archive" },
  { id: "word", label: "Word" },
  { id: "leaderboard", label: "Top 10" },
];

const SIZE_DEFAULTS: Record<AdSize, { w: number; h: number }> = {
  leaderboard: { w: 728, h: 90 },
  rectangle:   { w: 300, h: 250 },
  banner:      { w: 468, h: 60 },
};

interface OverlayZone {
  key: string;
  top: number;
  left: number;
  width: number;
  height: number;
  risk: "safe" | "caution" | "danger";
  label: string;
}

interface PlacedRect {
  zoneKey: string;
  adId: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

type ResizeDir = "e" | "s" | "se";

interface ResizeState {
  zoneKey: string;
  dir: ResizeDir;
  startMouseX: number;
  startMouseY: number;
  startW: number;
  startH: number;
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
  onResizeCommit: (zoneKey: string, w: number, h: number) => void;
}

function PagePreview({
  page, wordSlug, adPlacements, ads, dragId, reloadKey,
  onDrop, onRemove, onResizeCommit,
}: PagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [overlayZones, setOverlayZones] = useState<OverlayZone[]>([]);
  const [placedRects, setPlacedRects] = useState<PlacedRect[]>([]);
  const [iframeNaturalHeight, setIframeNaturalHeight] = useState(1200);
  const [scale, setScale] = useState(0.5);
  const [isDragOver, setIsDragOver] = useState(false);
  const [nearestZone, setNearestZone] = useState<OverlayZone | null>(null);
  const [resizingZone, setResizingZone] = useState<string | null>(null);
  const [liveSize, setLiveSize] = useState<{ w: number; h: number } | null>(null);
  const [committedSize, setCommittedSize] = useState<{ zoneKey: string; w: number; h: number } | null>(null);
  const liveSizeRef = useRef<{ w: number; h: number } | null>(null);
  const resizingRef = useRef<ResizeState | null>(null);
  const scaleRef = useRef(scale);

  const pageUrls: Record<PageId, string> = {
    home: "/",
    archive: "/archive",
    word: wordSlug ? `/word/${wordSlug}` : "/archive",
    leaderboard: "/leaderboard",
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

        const scrollTop = iframe.contentWindow?.scrollY ?? 0;
        const scrollLeft = iframe.contentWindow?.scrollX ?? 0;

        const pageZones = AD_ZONES.filter((z) => z.page === page);
        const result: OverlayZone[] = [];
        for (const zone of pageZones) {
          const el = doc.querySelector(`[data-ad-zone="${zone.key}"]`);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          result.push({
            key: zone.key,
            top: (rect.top + scrollTop) * s,
            left: (rect.left + scrollLeft) * s,
            width: rect.width * s,
            height: Math.max(rect.height, 60) * s,
            risk: zone.risk,
            label: zone.label,
          });
        }
        setOverlayZones(result);

        // Measure the actual .ad-slot elements (not zone wrappers) for placed ad rects
        const placed: PlacedRect[] = [];
        for (const [zoneKey, adId] of Object.entries(adPlacements)) {
          const slotEl = doc.querySelector(`[data-ad-zone="${zoneKey}"] .ad-slot`);
          if (!slotEl) continue;
          const rect = slotEl.getBoundingClientRect();
          placed.push({
            zoneKey,
            adId,
            top: (rect.top + scrollTop) * s,
            left: (rect.left + scrollLeft) * s,
            width: rect.width * s,
            height: rect.height * s,
          });
        }
        setPlacedRects(placed);
        setCommittedSize(null);
      } catch {
        /* cross-origin safety */
      }
    }, 900);
  }, [page, adPlacements]);

  // Page change: clear everything
  useEffect(() => {
    setOverlayZones([]);
    setPlacedRects([]);
    setCommittedSize(null);
  }, [page]);

  // Reload (resize commit): only clear zone outlines; keep placed rects visible during reload
  useEffect(() => {
    setOverlayZones([]);
  }, [reloadKey]);

  // Keep scaleRef in sync so resize closures always read the latest scale
  useEffect(() => { scaleRef.current = scale; }, [scale]);

  const startResize = useCallback((e: React.MouseEvent, pr: PlacedRect, dir: ResizeDir) => {
    e.preventDefault();
    e.stopPropagation();
    const naturalW = pr.width / scaleRef.current;
    const naturalH = pr.height / scaleRef.current;
    const state: ResizeState = { zoneKey: pr.zoneKey, dir, startMouseX: e.clientX, startMouseY: e.clientY, startW: naturalW, startH: naturalH };
    resizingRef.current = state;
    liveSizeRef.current = { w: naturalW, h: naturalH };
    setResizingZone(pr.zoneKey);
    setLiveSize({ w: naturalW, h: naturalH });

    const onMove = (me: MouseEvent) => {
      const r = resizingRef.current;
      if (!r) return;
      const s = scaleRef.current;
      const dx = (me.clientX - r.startMouseX) / s;
      const dy = (me.clientY - r.startMouseY) / s;
      const newW = r.dir === "s" ? r.startW : Math.max(80, r.startW + dx);
      const newH = r.dir === "e" ? r.startH : Math.max(30, r.startH + dy);
      liveSizeRef.current = { w: newW, h: newH };
      setLiveSize({ w: newW, h: newH });
    };

    const onUp = () => {
      const r = resizingRef.current;
      if (r && liveSizeRef.current) {
        const cw = Math.round(liveSizeRef.current.w);
        const ch = Math.round(liveSizeRef.current.h);
        setCommittedSize({ zoneKey: r.zoneKey, w: cw, h: ch });
        onResizeCommit(r.zoneKey, cw, ch);
      }
      resizingRef.current = null;
      liveSizeRef.current = null;
      setResizingZone(null);
      setLiveSize(null);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [onResizeCommit]);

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
      style={{ height: iframeNaturalHeight * scale }}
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

        {/* Snap indicator while dragging a new ad */}
        {isDragOver && dragId && nearestZone && (
          <div className="snap-indicator" style={{ top: nearestZone.top + nearestZone.height / 2 }}>
            <span className={`snap-indicator__label snap-label--${nearestZone.risk}`}>
              {nearestZone.label}
            </span>
          </div>
        )}

        {/* Placed-ad rects — directly on top of the actual ad slot, with resize handles */}
        {!dragId && placedRects.map((pr) => {
          const placedAd = ads.find((a) => a.id === pr.adId);
          const zone = AD_ZONES.find((z) => z.key === pr.zoneKey);
          if (!placedAd || !zone) return null;
          const ls = resizingZone === pr.zoneKey ? liveSize : null;
          const cs = committedSize?.zoneKey === pr.zoneKey ? committedSize : null;
          const dispW = ls ? ls.w * scale : (cs ? cs.w * scale : pr.width);
          const dispH = ls ? ls.h * scale : (cs ? cs.h * scale : pr.height);
          return (
            <div
              key={pr.zoneKey}
              className={`placed-ad-rect placed-ad-rect--${zone.risk}`}
              style={{ top: pr.top, left: pr.left, width: dispW, height: dispH }}
            >
              <div className="placed-ad-rect__label">
                <span className="placed-ad-rect__name">📌 {placedAd.name}</span>
                {(ls || cs) && <span className="placed-ad-rect__dims">{Math.round((ls ?? cs)!.w)}×{Math.round((ls ?? cs)!.h)}</span>}
                <button className="placed-ad-rect__remove" onClick={() => onRemove(pr.zoneKey)} title="Remove">✕</button>
              </div>
              {!zone.heightOnly && <div className="resize-handle resize-handle--e" onMouseDown={(e) => startResize(e, pr, "e")} />}
              <div className="resize-handle resize-handle--s" onMouseDown={(e) => startResize(e, pr, "s")} />
              {!zone.heightOnly && <div className="resize-handle resize-handle--se" onMouseDown={(e) => startResize(e, pr, "se")} />}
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
    ready, currentUser, approved, ads, adPlacements, placementMedia,
    createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone,
    setPlacementMedia, clearPlacementMedia,
    pushToast: storePushToast,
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
  const [uploadModal, setUploadModal] = useState<{
    zoneKey: string;
    file: File;
    dataUrl: string;
    mediaType: "image" | "video";
  } | null>(null);

  const handleResizeCommit = useCallback((zoneKey: string, w: number, h: number) => {
    const adId = adPlacements[zoneKey];
    if (!adId) return;
    updateAd(adId, { customW: w, customH: h });
    setReloadKey((k) => k + 1);
  }, [adPlacements, updateAd]);

  const handleFileChange = useCallback(
    (zoneKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = "";
      const MAX = 5 * 1024 * 1024;
      if (file.size > MAX) {
        storePushToast("File too large. Max 5 MB.", "error");
        return;
      }
      const mediaType: "image" | "video" = file.type.startsWith("video/") ? "video" : "image";
      const reader = new FileReader();
      reader.onload = () => {
        setUploadModal({ zoneKey, file, dataUrl: reader.result as string, mediaType });
      };
      reader.readAsDataURL(file);
    },
    [storePushToast],
  );

  const confirmUpload = useCallback(() => {
    if (!uploadModal) return;
    try {
      setPlacementMedia(uploadModal.zoneKey, uploadModal.dataUrl, uploadModal.mediaType);
      setReloadKey((k) => k + 1);
      storePushToast("Ad media saved!");
    } catch {
      storePushToast("Save failed — file may be too large for local storage.", "error");
    }
    setUploadModal(null);
  }, [uploadModal, setPlacementMedia, storePushToast]);

  const handleRemoveMedia = useCallback(
    (zoneKey: string) => {
      clearPlacementMedia(zoneKey);
      setReloadKey((k) => k + 1);
    },
    [clearPlacementMedia],
  );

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
          <p className="lead">Drag an ad onto the preview to place it. Edit its size below.</p>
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
                        <span className="ad-card__meta">
                          {ad.customW ?? SIZE_DEFAULTS[ad.size].w}×{ad.customH ?? SIZE_DEFAULTS[ad.size].h}px
                          {" · "}{ad.active ? "Active" : "Paused"}
                        </span>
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
                    <li key={zoneKey} className="ad-card ad-card--placed" onClick={() => setPage(zone.page as PageId)}>
                      <div className="ad-card__placed-top">
                        <div>
                          <b className="ad-card__name" style={{ fontSize: "0.8rem" }}>{zone.label}</b>
                          <span className="ad-card__meta">{ad.name}</span>
                        </div>
                        <button className="am-btn-icon am-btn-icon--danger" title="Remove" onClick={(e) => { e.stopPropagation(); handleRemove(zoneKey); }}>✕</button>
                      </div>
                      <div className="ad-card__media" onClick={(e) => e.stopPropagation()}>
                        {placementMedia[zoneKey] ? (
                          <>
                            <div className="ad-media-thumb-wrap">
                              {placementMedia[zoneKey].mediaType === "video"
                                ? <video src={placementMedia[zoneKey].mediaUrl} className="ad-media-thumb" muted />
                                : <img src={placementMedia[zoneKey].mediaUrl} alt="" className="ad-media-thumb" />
                              }
                            </div>
                            <div className="ad-media-row">
                              <label className="btn btn-line btn-xs ad-media-change-btn">
                                Change
                                <input type="file" accept="image/*,video/*" style={{ display: "none" }}
                                  onChange={(e) => handleFileChange(zoneKey, e)} />
                              </label>
                              <button className="btn btn-line btn-xs" onClick={() => handleRemoveMedia(zoneKey)}>Remove</button>
                            </div>
                          </>
                        ) : (
                          <label className="ad-attach-btn">
                            <span>📎 Attach media</span>
                            <input type="file" accept="image/*,video/*" style={{ display: "none" }}
                              onChange={(e) => handleFileChange(zoneKey, e)} />
                          </label>
                        )}
                      </div>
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
            onResizeCommit={handleResizeCommit}
          />
        </div>
      </div>

      {/* Danger confirmation modal */}
      {dangerId && dangerZone && typeof document !== "undefined" && createPortal(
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
        </div>,
        document.body
      )}

      {/* Upload preview modal */}
      {uploadModal && typeof document !== "undefined" && createPortal(
        <div className="am-modal-bg" onClick={() => setUploadModal(null)}>
          <div className="am-modal am-upload-modal" onClick={(e) => e.stopPropagation()}>
            <h2>Preview</h2>
            <div className="am-upload-preview">
              {uploadModal.mediaType === "video" ? (
                <video src={uploadModal.dataUrl} controls className="am-upload-media" />
              ) : (
                <img src={uploadModal.dataUrl} alt="Ad preview" className="am-upload-media" />
              )}
            </div>
            <p className="am-upload-meta">
              {uploadModal.file.name} · {formatFileSize(uploadModal.file.size)}
            </p>
            <div className="am-modal-actions">
              <button className="btn btn-primary btn-sm" onClick={confirmUpload}>Save</button>
              <button className="btn btn-line btn-sm" onClick={() => setUploadModal(null)}>Cancel</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Caution toast */}
      {toast && (
        <div className="am-toast">{toast}</div>
      )}
    </div>
  );
}
