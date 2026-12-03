"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { Ad, AdSize } from "@/lib/types";
import { AD_ZONES, getZone } from "@/lib/adZones";
import { toSafeUrl } from "@/lib/utils";
import type { PageId } from "@/lib/adZones";

// ── Icons ──────────────────────────────────────────────────────────────────
const IconEdit = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
    <path d="M8.5 1.5L11.5 4.5L3.5 12.5H0.5V9.5L8.5 1.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    <path d="M7 3L10 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);
const IconPause = () => (
  <svg width="12" height="13" viewBox="0 0 12 13" fill="none" aria-hidden="true">
    <rect x="1" y="1.5" width="3.5" height="10" rx="1" fill="currentColor"/>
    <rect x="7.5" y="1.5" width="3.5" height="10" rx="1" fill="currentColor"/>
  </svg>
);
const IconPlay = () => (
  <svg width="12" height="13" viewBox="0 0 12 13" fill="none" aria-hidden="true">
    <path d="M2 1.5L10 6.5L2 11.5V1.5Z" fill="currentColor"/>
  </svg>
);
const IconTrash = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
    <path d="M1.5 3.5H11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M4.5 3.5V2H8.5V3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M2.5 3.5L3.2 11H9.8L10.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
const IconX = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);
const IconCheck = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
    <path d="M2 7L5 10L11 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
const IconLock = () => (
  <svg width="11" height="13" viewBox="0 0 11 13" fill="none" aria-hidden="true">
    <rect x="1.5" y="5.5" width="8" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
    <path d="M3 5.5V4a2.5 2.5 0 015 0v1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
);

// ── Sample creatives ───────────────────────────────────────────────────────
function makeSvgUri(svg: string): string {
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.trim());
}

const SAMPLE_CREATIVES = {
  soda: {
    name: "Retro Soda",
    color: "#ff7ac6",
    url: makeSvgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 728 160" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff7ac6"/><stop offset="100%" stop-color="#ffe94a"/></linearGradient></defs><rect width="728" height="160" fill="url(#g)"/><circle cx="640" cy="80" r="95" fill="#2a2bf0" opacity=".2"/><text x="36" y="72" font-family="Georgia,serif" font-weight="900" font-size="38" fill="#15122e">FIZZPOP RETRO SODA</text><text x="38" y="108" font-family="Arial,sans-serif" font-weight="700" font-size="18" fill="#15122e">Zero sugar. Maximum main-character energy.</text><rect x="540" y="54" width="148" height="46" rx="23" fill="#15122e"/><text x="614" y="83" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="16" fill="#ffe94a">TRY NOW →</text></svg>`),
  },
  bootcamp: {
    name: "Bootcamp",
    color: "#7bf1a8",
    url: makeSvgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 728 160" preserveAspectRatio="xMidYMid slice"><rect width="728" height="160" fill="#15122e"/><rect x="14" y="14" width="700" height="132" rx="14" fill="none" stroke="#7bf1a8" stroke-width="3" stroke-dasharray="10 6"/><text x="42" y="74" font-family="monospace" font-weight="800" font-size="30" fill="#7bf1a8">&lt;CODE.PH BOOTCAMP /&gt;</text><text x="42" y="108" font-family="Arial,sans-serif" font-weight="600" font-size="17" fill="#fff">Ship your first full-stack app in 8 weeks.</text><rect x="526" y="54" width="160" height="48" rx="10" fill="#7bf1a8"/><text x="606" y="84" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="15" fill="#15122e">APPLY FREE</text></svg>`),
  },
  gig: {
    name: "Indie Gig",
    color: "#93c5fd",
    url: makeSvgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 728 160" preserveAspectRatio="xMidYMid slice"><rect width="728" height="160" fill="#2a2bf0"/><circle cx="90" cy="140" r="80" fill="#ff7ac6" opacity=".4"/><circle cx="660" cy="20" r="70" fill="#ffe94a" opacity=".5"/><text x="40" y="72" font-family="Georgia,serif" font-weight="900" font-size="36" fill="#ffe94a">MANILA INDIE NIGHTS</text><text x="42" y="106" font-family="Arial,sans-serif" font-weight="700" font-size="17" fill="#fff">Live sets · Vinyl swap · Dec 18 @ Makati</text><rect x="538" y="54" width="150" height="46" rx="23" fill="#ff7ac6" stroke="#15122e" stroke-width="3"/><text x="613" y="83" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="15" fill="#15122e">GET TICKETS</text></svg>`),
  },
};

// ── Ad colors ──────────────────────────────────────────────────────────────
const AD_COLORS = ["#f6e4de", "#e4eedd", "#ece6d6", "#e4e4ee", "#f3e6c8"];
function getAdColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = ((h * 31) + id.charCodeAt(i)) | 0;
  return AD_COLORS[Math.abs(h) % AD_COLORS.length];
}

// ── Helpers ────────────────────────────────────────────────────────────────
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ── Constants ──────────────────────────────────────────────────────────────
const SIZE_OPTS: AdSize[] = ["leaderboard", "rectangle", "banner"];
const SIZE_LABELS: Record<AdSize, string> = {
  leaderboard: "Leaderboard (728×90)",
  rectangle:   "Rectangle (300×250)",
  banner:      "Banner (468×60)",
};
const PAGES: { id: PageId; label: string; url: string }[] = [
  { id: "home",        label: "Home",    url: "genzarchives.ph/" },
  { id: "archive",     label: "Archive", url: "genzarchives.ph/archive" },
  { id: "word",        label: "Word",    url: "genzarchives.ph/word/…" },
  { id: "leaderboard", label: "Top 10",  url: "genzarchives.ph/leaderboard" },
];
const SIZE_DEFAULTS: Record<AdSize, { w: number; h: number }> = {
  leaderboard: { w: 728, h: 90 },
  rectangle:   { w: 300, h: 250 },
  banner:      { w: 468, h: 60 },
};
const SIZE_PRESETS = [
  { label: "728×90",  w: 728, h: 90 },
  { label: "468×60",  w: 468, h: 60 },
  { label: "300×250", w: 300, h: 250 },
];

// ── Types ──────────────────────────────────────────────────────────────────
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

// ── PagePreview ────────────────────────────────────────────────────────────
interface PagePreviewProps {
  page: PageId;
  wordSlug: string;
  adPlacements: Record<string, string>;
  ads: Ad[];
  dragId: string | null;
  reloadKey: number;
  viewport: "desktop" | "mobile";
  highlightSlots: boolean;
  selectedZoneKey: string | null;
  onDrop: (zoneKey: string) => void;
  onRemove: (zoneKey: string) => void;
  onResizeCommit: (zoneKey: string, w: number, h: number) => void;
  onZoneClick: (zoneKey: string) => void;
}

function PagePreview({
  page, wordSlug, adPlacements, ads, dragId, reloadKey,
  viewport, highlightSlots, selectedZoneKey,
  onDrop, onRemove, onResizeCommit, onZoneClick,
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

  const iframeWidth = viewport === "mobile" ? 375 : 1280;

  const pageUrls: Record<PageId, string> = {
    home: "/?adPreview=1",
    archive: "/archive?adPreview=1",
    word: wordSlug ? `/word/${wordSlug}?adPreview=1` : "/archive?adPreview=1",
    leaderboard: "/leaderboard?adPreview=1",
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
        scaleRef.current = s;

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

        const placed: PlacedRect[] = [];
        for (const [zoneKey, adId] of Object.entries(adPlacements)) {
          const el = doc.querySelector(`[data-ad-zone="${zoneKey}"] .ad-slot`)
            ?? doc.querySelector(`[data-ad-zone="${zoneKey}"]`);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          placed.push({
            zoneKey, adId,
            top: (rect.top + scrollTop) * s,
            left: (rect.left + scrollLeft) * s,
            width: rect.width * s,
            height: Math.max(rect.height, 60) * s,
          });
        }
        setPlacedRects(placed);
        setCommittedSize(null);
      } catch { /* cross-origin safety */ }
    }, 900);
  }, [page, adPlacements]);

  useEffect(() => {
    setOverlayZones([]);
    setPlacedRects([]);
    setCommittedSize(null);
  }, [page]);

  useEffect(() => { setOverlayZones([]); }, [reloadKey]);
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

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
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
  }, [overlayZones]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
      setNearestZone(null);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (nearestZone) onDrop(nearestZone.key);
    setNearestZone(null);
  }, [nearestZone, onDrop]);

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
        key={`${reloadKey}-${viewport}`}
        ref={iframeRef}
        src={pageUrls[page]}
        title={`${page} preview`}
        className="page-iframe"
        style={{
          width: `${iframeWidth}px`,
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
            <span className={`snap-indicator__label snap-label--${nearestZone.risk}`}>{nearestZone.label}</span>
          </div>
        )}

        {/* Empty zone overlays when highlight is on */}
        {highlightSlots && overlayZones
          .filter((z) => !adPlacements[z.key])
          .map((z) => (
            <div
              key={z.key}
              className={`zone-overlay zone-overlay--${z.risk}${selectedZoneKey === z.key ? " zone-overlay--selected" : ""}`}
              style={{ top: z.top, left: z.left, width: z.width, height: z.height }}
              onClick={() => onZoneClick(z.key)}
            >
              <span className="zone-overlay__label">{z.label}</span>
            </div>
          ))}

        {/* Placed-ad rects with resize handles */}
        {!dragId && placedRects.map((pr) => {
          const placedAd = ads.find((a) => a.id === pr.adId);
          const zone = AD_ZONES.find((z) => z.key === pr.zoneKey);
          if (!placedAd || !zone) return null;
          const ls = resizingZone === pr.zoneKey ? liveSize : null;
          const cs = committedSize?.zoneKey === pr.zoneKey ? committedSize : null;
          const dispW = ls ? ls.w * scale : (cs ? cs.w * scale : pr.width);
          const dispH = ls ? ls.h * scale : (cs ? cs.h * scale : pr.height);
          const isSelected = selectedZoneKey === pr.zoneKey;
          return (
            <div
              key={pr.zoneKey}
              className={`placed-ad-rect placed-ad-rect--${zone.risk}${isSelected ? " placed-ad-rect--selected" : ""}`}
              style={{ top: pr.top, left: pr.left, width: dispW, height: dispH }}
              onClick={(e) => { e.stopPropagation(); onZoneClick(pr.zoneKey); }}
            >
              <div className="placed-ad-rect__label">
                <span className="placed-ad-rect__name">{placedAd.name}</span>
                {(ls || cs) && <span className="placed-ad-rect__dims">{Math.round((ls ?? cs)!.w)}×{Math.round((ls ?? cs)!.h)}</span>}
                <button className="placed-ad-rect__remove" onClick={(e) => { e.stopPropagation(); onRemove(pr.zoneKey); }} title="Remove">✕</button>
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

// ── Main page ──────────────────────────────────────────────────────────────
export default function AdminAdsPage() {
  const router = useRouter();
  const {
    ready, currentUser, approved, ads, adPlacements, publishedPlacements, placementMedia,
    placementLinks, publishedLinks, setPlacementLink,
    createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone,
    publishPlacements, setPlacementMedia, clearPlacementMedia,
    pushToast: storePushToast,
  } = useStore();

  // existing state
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
    zoneKey: string; file: File; dataUrl: string; mediaType: "image" | "video";
  } | null>(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);

  // new state
  const [selectedZoneKey, setSelectedZoneKey] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [highlightSlots, setHighlightSlots] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreator, setShowCreator] = useState(false);

  const handleResizeCommit = useCallback((zoneKey: string, w: number, h: number) => {
    const adId = adPlacements[zoneKey];
    if (!adId) return;
    updateAd(adId, { customW: w, customH: h });
    setReloadKey((k) => k + 1);
  }, [adPlacements, updateAd]);

  const handleFileChange = useCallback((zoneKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > 5 * 1024 * 1024) { storePushToast("File too large. Max 5 MB.", "error"); return; }
    const mediaType: "image" | "video" = file.type.startsWith("video/") ? "video" : "image";
    const reader = new FileReader();
    reader.onload = () => setUploadModal({ zoneKey, file, dataUrl: reader.result as string, mediaType });
    reader.readAsDataURL(file);
  }, [storePushToast]);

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

  const handleRemoveMedia = useCallback((zoneKey: string) => {
    clearPlacementMedia(zoneKey);
    setReloadKey((k) => k + 1);
  }, [clearPlacementMedia]);

  useEffect(() => {
    if (ready && (!currentUser || currentUser.role !== "admin")) router.replace("/admin");
  }, [ready, currentUser, router]);

  useEffect(() => {
    // Unsaved = the draft (placements or destination links) differs from what is live.
    const differs = (a: Record<string, string>, b: Record<string, string>) =>
      [...new Set([...Object.keys(a), ...Object.keys(b)])].some((k) => a[k] !== b[k]);
    setHasUnsaved(differs(adPlacements, publishedPlacements) || differs(placementLinks, publishedLinks));
  }, [adPlacements, publishedPlacements, placementLinks, publishedLinks]);

  if (!ready) return <div className="loading"><div className="spinner" /></div>;
  if (!currentUser || currentUser.role !== "admin") return null;

  const wordSlug = approved[0]?.slug ?? "";

  const pushToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  };

  const handleSave = () => {
    publishPlacements();
    setReloadKey((k) => k + 1);
    pushToast("Changes published!");
  };

  const handleCreate = () => {
    if (!newName.trim()) return;
    createAd(newName, newSize);
    setNewName("");
    setNewSize("leaderboard");
    setShowCreator(false);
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
    if (zone?.risk === "danger") { setDangerId(dragId); setDangerZone(zoneKey); return; }
    placeAd(zoneKey, dragId);
    setReloadKey((k) => k + 1);
    setDragId(null);
    setSelectedZoneKey(zoneKey);
    if (zone?.risk === "caution") pushToast(`Heads up: "${zone.label}" is near important content.`);
  };

  const handleRemove = (zoneKey: string) => {
    removeAdFromZone(zoneKey);
    setReloadKey((k) => k + 1);
    if (selectedZoneKey === zoneKey) setSelectedZoneKey(null);
  };

  const confirmDanger = () => {
    if (dangerId && dangerZone) {
      placeAd(dangerZone, dangerId);
      setReloadKey((k) => k + 1);
      setSelectedZoneKey(dangerZone);
    }
    setDangerId(null);
    setDangerZone(null);
    setDragId(null);
  };

  const handleZoneClick = (zoneKey: string) => {
    setSelectedZoneKey((prev) => (prev === zoneKey ? null : zoneKey));
    const zone = getZone(zoneKey);
    if (zone && zone.page !== page) setPage(zone.page as PageId);
  };

  const handleAssign = (zoneKey: string, adId: string) => {
    const zone = getZone(zoneKey);
    if (zone?.risk === "danger") { setDangerId(adId); setDangerZone(zoneKey); return; }
    placeAd(zoneKey, adId);
    setReloadKey((k) => k + 1);
    if (zone?.risk === "caution") pushToast(`Heads up: "${zone.label}" is near important content.`);
  };

  const handleInspectorDimChange = (zoneKey: string, field: "w" | "h", val: number) => {
    const adId = adPlacements[zoneKey];
    if (!adId) return;
    const ad = ads.find((a) => a.id === adId);
    if (!ad) return;
    const curW = ad.customW ?? SIZE_DEFAULTS[ad.size].w;
    const curH = ad.customH ?? SIZE_DEFAULTS[ad.size].h;
    if (field === "w") updateAd(adId, { customW: Math.max(80, Math.min(1200, val)), customH: curH });
    else updateAd(adId, { customW: curW, customH: Math.max(30, Math.min(600, val)) });
    setReloadKey((k) => k + 1);
  };

  const handleInspectorPreset = (zoneKey: string, w: number, h: number) => {
    const adId = adPlacements[zoneKey];
    if (!adId) return;
    updateAd(adId, { customW: w, customH: h });
    setReloadKey((k) => k + 1);
  };

  const applySample = (zoneKey: string, key: keyof typeof SAMPLE_CREATIVES) => {
    const s = SAMPLE_CREATIVES[key];
    setPlacementMedia(zoneKey, s.url, "image");
    setReloadKey((k) => k + 1);
    pushToast(`Applied "${s.name}" sample creative.`);
  };

  const filteredAds = searchQuery.trim()
    ? ads.filter((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()) || a.size.includes(searchQuery.toLowerCase()))
    : ads;

  const currentPagePlacements = Object.entries(adPlacements).filter(([k]) => getZone(k)?.page === page);
  const activePageObj = PAGES.find((p) => p.id === page);

  // Inspector derived state
  const selZone = selectedZoneKey ? getZone(selectedZoneKey) : null;
  const selAdId = selectedZoneKey ? adPlacements[selectedZoneKey] : null;
  const selAd = selAdId ? ads.find((a) => a.id === selAdId) : null;
  const selMedia = selectedZoneKey ? placementMedia[selectedZoneKey] : null;
  const selW = selAd ? (selAd.customW ?? SIZE_DEFAULTS[selAd.size].w) : 0;
  const selH = selAd ? (selAd.customH ?? SIZE_DEFAULTS[selAd.size].h) : 0;

  return (
    <div className="ad-manager">

      {/* ── Page header ── */}
      <div className="am-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Ad Manager</h1>
          <p className="lead">Drag ads onto slot areas in the preview, or click a slot to assign from the inspector.</p>
        </div>
        <div className="am-header-actions">
          {hasUnsaved && (
            <span className="am-unsaved-pill">
              <span className="am-unsaved-dot" />
              Unsaved changes
            </span>
          )}
          <button className="am-publish-btn" onClick={handleSave}>
            <IconCheck /> Publish Changes
          </button>
        </div>
      </div>

      {/* ── 3-col workspace ── */}
      <div className="am-workspace">

        {/* ── LEFT: Ad Library ── */}
        <aside className="am-library-col">
          <div className="am-library-card">

            <div className="am-library-header">
              <div className="am-library-title">
                Ad Library
                <span className="am-library-count">{ads.length}</span>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowCreator((v) => !v)}
              >
                {showCreator ? "✕ Close" : "+ New Ad"}
              </button>
            </div>

            {showCreator && (
              <div className="am-creator-card">
                <div className="am-creator-label">New Ad Unit</div>
                <input
                  className="am-input"
                  placeholder="Ad name (e.g., Matcha Drop)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                  autoFocus
                />
                <select className="am-select" value={newSize} onChange={(e) => setNewSize(e.target.value as AdSize)}>
                  {SIZE_OPTS.map((s) => <option key={s} value={s}>{SIZE_LABELS[s]}</option>)}
                </select>
                <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={!newName.trim()}>
                  + Add to Library
                </button>
              </div>
            )}

            <div className="am-search-wrap">
              <svg className="am-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2.5"/>
                <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
              <input
                className="am-search-input"
                placeholder="Filter ads…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {ads.length === 0 && (
              <p className="am-empty">No ads yet. Create one above and drag it onto the preview.</p>
            )}
            {ads.length > 0 && filteredAds.length === 0 && (
              <p className="am-empty">No ads match &ldquo;{searchQuery}&rdquo;.</p>
            )}

            <ul className="am-lib-list">
              {filteredAds.map((ad) => {
                const color = getAdColor(ad.id);
                const placedCount = Object.values(adPlacements).filter((id) => id === ad.id).length;
                return (
                  <li
                    key={ad.id}
                    className={`am-lib-item${!ad.active ? " am-lib-item--paused" : ""}${dragId === ad.id ? " am-lib-item--dragging" : ""}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", ad.id);
                      e.dataTransfer.effectAllowed = "copy";
                      setDragId(ad.id);
                    }}
                    onDragEnd={() => { if (!dangerZone) setDragId(null); }}
                  >
                    {editId === ad.id ? (
                      <div className="am-lib-edit">
                        <input
                          className="am-input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleEditSave(); if (e.key === "Escape") setEditId(null); }}
                          autoFocus
                        />
                        <select className="am-select" value={editSize} onChange={(e) => setEditSize(e.target.value as AdSize)}>
                          {SIZE_OPTS.map((s) => <option key={s} value={s}>{SIZE_LABELS[s]}</option>)}
                        </select>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className="btn btn-primary btn-sm" onClick={handleEditSave}>Save</button>
                          <button className="btn btn-line btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="am-drag-handle" title="Drag onto preview">
                          {Array.from({ length: 6 }).map((_, i) => <span key={i} className="am-drag-dot" />)}
                        </div>
                        <div className="am-lib-thumb" style={{ background: color }}>
                          {ad.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="am-lib-info">
                          <div className="am-lib-name-row">
                            <span className="am-lib-name">{ad.name}</span>
                            <span className={`am-lib-status${ad.active ? " am-lib-status--active" : " am-lib-status--paused"}`}>
                              {ad.active ? "Active" : "Paused"}
                            </span>
                          </div>
                          <span className="am-lib-meta">
                            {SIZE_DEFAULTS[ad.size].w}×{SIZE_DEFAULTS[ad.size].h}px · {ad.size.charAt(0).toUpperCase() + ad.size.slice(1)}
                            {placedCount > 0 && <span className="am-lib-placed"> · {placedCount} placed</span>}
                          </span>
                        </div>
                        <div className="am-lib-actions">
                          <button className="am-btn-icon" title="Edit" onClick={() => handleEdit(ad.id)}><IconEdit /></button>
                          <button
                            className={`am-btn-icon${!ad.active ? " am-btn-icon--muted" : ""}`}
                            title={ad.active ? "Pause" : "Activate"}
                            onClick={() => toggleAd(ad.id)}
                          >
                            {ad.active ? <IconPause /> : <IconPlay />}
                          </button>
                          <button className="am-btn-icon am-btn-icon--danger" title="Delete" onClick={() => deleteAd(ad.id)}><IconTrash /></button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>

            {ads.length > 0 && (
              <p className="am-library-hint">Drag a card onto a dashed slot in the preview →</p>
            )}
          </div>
        </aside>

        {/* ── CENTER: Preview Canvas ── */}
        <section className="am-preview-col">
          <div className="am-control-bar">
            <div className="am-page-tabs">
              {PAGES.map((p) => {
                const count = Object.keys(adPlacements).filter((k) => getZone(k)?.page === p.id).length;
                return (
                  <button
                    key={p.id}
                    className={`am-page-tab${page === p.id ? " am-page-tab--active" : ""}`}
                    onClick={() => setPage(p.id)}
                  >
                    {p.label}
                    {count > 0 && <span className="am-tab-badge">{count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="am-ctrl-right">
              <div className="am-vp-toggle">
                <button className={`am-vp-btn${viewport === "desktop" ? " am-vp-btn--active" : ""}`} onClick={() => setViewport("desktop")}>Desktop</button>
                <button className={`am-vp-btn${viewport === "mobile" ? " am-vp-btn--active" : ""}`} onClick={() => setViewport("mobile")}>Mobile</button>
              </div>
              <label className="am-hl-toggle">
                <input type="checkbox" checked={highlightSlots} onChange={(e) => setHighlightSlots(e.target.checked)} style={{ accentColor: "var(--accent)" }} />
                Highlight Slots
              </label>
            </div>
          </div>

          <div className="am-browser-frame">
            <div className="am-browser-bar">
              <div className="am-traffic-lights">
                <span className="am-tl am-tl--red" />
                <span className="am-tl am-tl--yellow" />
                <span className="am-tl am-tl--green" />
              </div>
              <div className="am-url-bar">
                <IconLock />
                <span className="am-url-text">{activePageObj?.url}</span>
              </div>
              <span className="am-live-label">Live Canvas</span>
            </div>

            <PagePreview
              page={page}
              wordSlug={wordSlug}
              adPlacements={adPlacements}
              ads={ads}
              dragId={dragId}
              reloadKey={reloadKey}
              viewport={viewport}
              highlightSlots={highlightSlots}
              selectedZoneKey={selectedZoneKey}
              onDrop={handleDrop}
              onRemove={handleRemove}
              onResizeCommit={handleResizeCommit}
              onZoneClick={handleZoneClick}
            />
          </div>
        </section>

        {/* ── RIGHT: Inspector ── */}
        <aside className="am-inspector-col">
          <div className="am-inspector-panel">

            {/* Case 1: Zone with placed ad */}
            {selZone && selAd ? (
              <>
                <div className="am-inspector-header am-inspector-header--filled">
                  <div>
                    <div className="am-inspector-sublabel">{PAGES.find((p) => p.id === selZone.page)?.label} · Slot</div>
                    <div className="am-inspector-title">{selZone.label}</div>
                  </div>
                  <button className="am-deselect-btn" onClick={() => setSelectedZoneKey(null)}><IconX /></button>
                </div>
                <div className="am-inspector-body">

                  {/* Assigned ad */}
                  <div>
                    <div className="am-inspector-label">Assigned Ad</div>
                    <div className="am-inspector-row" style={{ marginTop: 6 }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{selAd.name}</div>
                        <div style={{ fontSize: "0.72rem", color: "var(--ink)" }}>{selAd.size}</div>
                      </div>
                      <button
                        className={`am-toggle-ad-btn${selAd.active ? " am-toggle-ad-btn--active" : ""}`}
                        onClick={() => toggleAd(selAd.id)}
                      >
                        {selAd.active ? "● Active" : "❚❚ Paused"}
                      </button>
                    </div>
                  </div>

                  {/* Dimensions */}
                  <div>
                    <div className="am-inspector-label">Live Dimensions</div>
                    <div className="am-dim-grid" style={{ marginTop: 8 }}>
                      <div>
                        <label className="am-dim-label">Width (px)</label>
                        <input type="number" className="am-dim-input" min={80} max={1200} value={selW}
                          onChange={(e) => handleInspectorDimChange(selZone.key, "w", Number(e.target.value))} />
                      </div>
                      <div>
                        <label className="am-dim-label">Height (px)</label>
                        <input type="number" className="am-dim-input" min={30} max={600} value={selH}
                          onChange={(e) => handleInspectorDimChange(selZone.key, "h", Number(e.target.value))} />
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                      <input type="range" className="am-range" min={80} max={1200} value={selW}
                        onChange={(e) => handleInspectorDimChange(selZone.key, "w", Number(e.target.value))} />
                      <input type="range" className="am-range" min={30} max={600} value={selH}
                        onChange={(e) => handleInspectorDimChange(selZone.key, "h", Number(e.target.value))} />
                    </div>
                    <div className="am-preset-pills" style={{ marginTop: 8 }}>
                      {SIZE_PRESETS.map((p) => (
                        <button key={p.label} className="am-preset-pill" onClick={() => handleInspectorPreset(selZone.key, p.w, p.h)}>{p.label}</button>
                      ))}
                    </div>
                  </div>

                  {/* Media */}
                  <div className="am-inspector-section">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <div className="am-inspector-label">Media / Creative</div>
                      {selMedia && (
                        <button className="am-clear-media-btn" onClick={() => handleRemoveMedia(selZone.key)}>Clear</button>
                      )}
                    </div>
                    {selMedia ? (
                      <div>
                        <div className="am-media-preview-wrap">
                          {selMedia.mediaType === "video"
                            ? <video src={selMedia.mediaUrl} className="am-media-preview-img" muted controls />
                            : <img src={selMedia.mediaUrl} alt="" className="am-media-preview-img" />
                          }
                        </div>
                        <label className="am-upload-label" style={{ marginTop: 6 }}>
                          Replace
                          <input type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => handleFileChange(selZone.key, e)} />
                        </label>
                      </div>
                    ) : (
                      <label className="am-upload-label">
                        Upload image or video
                        <div style={{ fontSize: "0.72rem", color: "var(--ink)", marginTop: 2 }}>PNG, JPG, GIF, SVG, MP4 · max 5 MB</div>
                        <input type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => handleFileChange(selZone.key, e)} />
                      </label>
                    )}
                    <div style={{ fontSize: "0.75rem", color: "var(--ink)", margin: "10px 0 6px", fontWeight: 600 }}>Or use a sample:</div>
                    <div className="am-sample-grid">
                      {(Object.entries(SAMPLE_CREATIVES) as [keyof typeof SAMPLE_CREATIVES, typeof SAMPLE_CREATIVES[keyof typeof SAMPLE_CREATIVES]][]).map(([key, s]) => (
                        <button
                          key={key}
                          className="am-sample-btn"
                          style={{ background: s.color + "55" }}
                          onClick={() => applySample(selZone.key, key)}
                        >{s.name}</button>
                      ))}
                    </div>
                  </div>

                  {/* Destination URL */}
                  <div className="am-inspector-section">
                    <label className="am-inspector-label" style={{ display: "block", marginBottom: 6 }}>Destination URL</label>
                    <input
                      type="url"
                      className="am-url-input"
                      placeholder="https://example.com"
                      value={placementLinks[selZone.key] ?? ""}
                      onChange={(e) => setPlacementLink(selZone.key, e.target.value)}
                    />
                    {placementLinks[selZone.key] && !toSafeUrl(placementLinks[selZone.key]) ? (
                      <p className="am-url-hint am-url-hint--bad">Enter a web address like https://example.com</p>
                    ) : (
                      <p className="am-url-hint">Visitors who click the ad open this link in a new tab, after you publish.</p>
                    )}
                  </div>

                  <button className="am-remove-btn" onClick={() => handleRemove(selZone.key)}>
                    Remove from Slot
                  </button>
                </div>
              </>
            ) : selZone && !selAd ? (
              /* Case 2: Empty zone selected */
              <>
                <div className="am-inspector-header am-inspector-header--empty">
                  <div>
                    <div className="am-inspector-sublabel">Empty Slot · {PAGES.find((p) => p.id === selZone.page)?.label}</div>
                    <div className="am-inspector-title">{selZone.label}</div>
                  </div>
                  <button className="am-deselect-btn" onClick={() => setSelectedZoneKey(null)}><IconX /></button>
                </div>
                <div className="am-inspector-body">
                  <div className="am-inspector-label">Quick Assign from Library</div>
                  {ads.length === 0 ? (
                    <p className="am-empty" style={{ textAlign: "left" }}>No ads in library yet.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                      {ads.map((ad) => (
                        <button key={ad.id} className="am-assign-card" onClick={() => handleAssign(selZone.key, ad.id)}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: "0.82rem" }}>{ad.name}</div>
                            <div style={{ fontSize: "0.72rem", color: "var(--ink)" }}>{SIZE_DEFAULTS[ad.size].w}×{SIZE_DEFAULTS[ad.size].h}px</div>
                          </div>
                          <span className="am-assign-place-btn">Place</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Case 3: Nothing selected — page summary */
              <>
                <div className="am-inspector-header am-inspector-header--default">
                  <div>
                    <div className="am-inspector-sublabel">Inspector</div>
                    <div className="am-inspector-title">{PAGES.find((p) => p.id === page)?.label} Page</div>
                  </div>
                </div>
                <div className="am-inspector-body">
                  {currentPagePlacements.length === 0 ? (
                    <div className="am-inspector-empty">
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" style={{ display: "block", margin: "0 auto 8px" }}><rect x="3" y="5" width="18" height="14" /><path d="M3 9h18M8 13h8" strokeDasharray="2 2" /></svg>
                      <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>No ads placed here yet</div>
                      <p style={{ fontSize: "0.78rem", color: "var(--ink)", marginTop: 4 }}>
                        Drag an ad from the library or click a dashed slot to assign.
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {currentPagePlacements.map(([zKey, adId]) => {
                        const ad = ads.find((a) => a.id === adId);
                        const zone = getZone(zKey);
                        if (!ad || !zone) return null;
                        return (
                          <button key={zKey} className="am-slot-summary" onClick={() => setSelectedZoneKey(zKey)}>
                            <div>
                              <div style={{ fontSize: "0.68rem", fontWeight: 600, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{zone.label}</div>
                              <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{ad.name}</div>
                              <div style={{ fontSize: "0.72rem", color: "var(--ink)" }}>
                                {ad.customW ?? SIZE_DEFAULTS[ad.size].w}×{ad.customH ?? SIZE_DEFAULTS[ad.size].h}px
                              </div>
                            </div>
                            <span style={{ fontSize: "0.78rem", fontWeight: 600 }}>Edit →</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="am-tip-card">
                    <div className="am-tip-title">Studio tip</div>
                    Drag an ad from the library onto the preview, or toggle <strong>Slots</strong> and click any dashed area to assign directly from the inspector.
                  </div>
                </div>
              </>
            )}

          </div>
        </aside>

      </div>{/* am-workspace */}

      {/* Modals */}
      {dangerId && dangerZone && typeof document !== "undefined" && createPortal(
        <div className="am-modal-bg" onClick={() => { setDangerId(null); setDangerZone(null); setDragId(null); }}>
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <h2>High disruption risk</h2>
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

      {uploadModal && typeof document !== "undefined" && createPortal(
        <div className="am-modal-bg" onClick={() => setUploadModal(null)}>
          <div className="am-modal am-upload-modal" onClick={(e) => e.stopPropagation()}>
            <h2>Preview</h2>
            <div className="am-upload-preview">
              {uploadModal.mediaType === "video"
                ? <video src={uploadModal.dataUrl} controls className="am-upload-media" />
                : <img src={uploadModal.dataUrl} alt="Ad preview" className="am-upload-media" />
              }
            </div>
            <p className="am-upload-meta">{uploadModal.file.name} · {formatFileSize(uploadModal.file.size)}</p>
            <div className="am-modal-actions">
              <button className="btn btn-primary btn-sm" onClick={confirmUpload}>Save</button>
              <button className="btn btn-line btn-sm" onClick={() => setUploadModal(null)}>Cancel</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {toast && <div className="am-toast">{toast}</div>}
    </div>
  );
}
