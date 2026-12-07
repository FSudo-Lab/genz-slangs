"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import type { Ad, AdCreative, AdMedia, AdSize } from "@/lib/types";
import { saveAdMedia, useAdMediaUrl } from "@/lib/adMedia";
import { adRunStatus, adWindow, todayISO } from "@/lib/adSchedule";
import { AD_ZONES, getZone } from "@/lib/adZones";
import { toSafeUrl } from "@/lib/utils";
import { validateForPublish, type PublishIssue } from "@/lib/adValidation";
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

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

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
  count: number;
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
  adPlacements: Record<string, string[]>;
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
  const stageRef = useRef<HTMLDivElement>(null);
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
      const stage = stageRef.current;
      if (!iframe || !stage) return;
      try {
        const doc = iframe.contentDocument;
        if (!doc || !doc.body) return;
        const pageW = Math.max(doc.documentElement.scrollWidth, 1);
        const pageH = doc.documentElement.scrollHeight;
        const containerW = stage.clientWidth || 600;
        // Never scale up: a 375px phone page must stay phone-sized, not blow up to fill the pane.
        const s = Math.min(1, containerW / pageW);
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
        for (const [zoneKey, ids] of Object.entries(adPlacements)) {
          const adId = ids[0];
          if (!adId) continue;
          const el = doc.querySelector(`[data-ad-zone="${zoneKey}"] .ad-slot`)
            ?? doc.querySelector(`[data-ad-zone="${zoneKey}"]`);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          placed.push({
            zoneKey, adId, count: ids.length,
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

  // Re-fit the preview when the window (or phone orientation) changes.
  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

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
    <div ref={stageRef} className="iframe-stage">
    <div
      ref={containerRef}
      className={`iframe-preview-wrap${isDragOver && dragId ? " preview-dragover" : ""}`}
      style={{ height: iframeNaturalHeight * scale, width: iframeWidth * scale }}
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
                <span className="placed-ad-rect__name">{placedAd.name}{pr.count > 1 ? ` +${pr.count - 1}` : ""}</span>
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
    </div>
  );
}

// ── Small pieces ───────────────────────────────────────────────────────────
function AdThumb({ ad }: { ad: Ad }) {
  const media = (ad.creatives ?? []).find((c) => c.media)?.media;
  const url = useAdMediaUrl(media);
  return (
    <div className="am-lib-thumb" style={{ background: url ? "var(--ink)" : getAdColor(ad.id) }}>
      {url ? (
        media?.type === "video"
          ? <video src={url} muted preload="metadata" />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={url} alt="" />
      ) : (
        ad.name.charAt(0).toUpperCase()
      )}
    </div>
  );
}

function MediaPreview({ media }: { media: AdMedia }) {
  const url = useAdMediaUrl(media);
  if (!url) return <div className="am-media-missing">Loading creative…</div>;
  return media.type === "video"
    ? <video src={url} className="am-media-preview-img" muted controls />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={url} alt="" className="am-media-preview-img" />;
}

function RunChip({ ad }: { ad: Ad }) {
  const status = adRunStatus(ad);
  if (status.state === "always") return null;
  return <span className={`am-run am-run--${status.state}`}>{status.label}</span>;
}

type MobileTab = "library" | "preview" | "inspector";

// ── Main page ──────────────────────────────────────────────────────────────
export default function AdminAdsPage() {
  const router = useRouter();
  const {
    ready, currentUser, approved, ads, publishedAds, adPlacements, publishedPlacements,
    createAd, updateAd, toggleAd, deleteAd, placeAd, removeAdFromZone,
    publishPlacements,
    pushToast: storePushToast,
  } = useStore();

  const [page, setPage] = useState<PageId>("home");
  const [newName, setNewName] = useState("");
  const [newSize, setNewSize] = useState<AdSize>("leaderboard");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dangerId, setDangerId] = useState<string | null>(null);
  const [dangerZone, setDangerZone] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [uploadModal, setUploadModal] = useState<{
    adId: string; creativeId: string; file: File; previewUrl: string; mediaType: "image" | "video";
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishIssues, setPublishIssues] = useState<PublishIssue[] | null>(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);

  const [selectedZoneKey, setSelectedZoneKey] = useState<string | null>(null);
  const [selectedAdId, setSelectedAdId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [highlightSlots, setHighlightSlots] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreator, setShowCreator] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("preview");

  // On a phone the preview should start as the phone view; the desktop view is unreadable at that width.
  useEffect(() => {
    if (window.matchMedia("(max-width: 760px)").matches) setViewport("mobile");
  }, []);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Resizing on the canvas sizes every ad that rotates in that slot, so the slot stays one size.
  const handleResizeCommit = useCallback((zoneKey: string, w: number, h: number) => {
    const ids = adPlacements[zoneKey] ?? [];
    if (ids.length === 0) return;
    for (const id of ids) updateAd(id, { customW: w, customH: h });
    reload();
  }, [adPlacements, updateAd, reload]);

  // Pictures live on the ad; always read the latest ad from the store so quick edits don't overwrite each other.
  const adsRef = useRef(ads);
  adsRef.current = ads;
  const patchCreative = useCallback((adId: string, creativeId: string, patch: Partial<AdCreative>) => {
    const ad = adsRef.current.find((a) => a.id === adId);
    if (!ad) return;
    const next = (ad.creatives ?? []).map((c) => (c.id === creativeId ? { ...c, ...patch } : c));
    for (const c of next) {
      for (const k of Object.keys(c) as (keyof AdCreative)[]) if (c[k] === undefined) delete c[k];
    }
    updateAd(adId, { creatives: next });
  }, [updateAd]);
  const addCreative = (ad: Ad) => {
    const c: AdCreative = { id: `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` };
    updateAd(ad.id, { creatives: [...(ad.creatives ?? []), c] });
  };
  const removeCreative = (ad: Ad, creativeId: string) => {
    updateAd(ad.id, { creatives: (ad.creatives ?? []).filter((c) => c.id !== creativeId) });
    reload();
  };

  const handleFileChange = useCallback((adId: string, creativeId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^(image|video)\//.test(file.type)) { storePushToast("Choose an image, GIF or video file.", "error"); return; }
    if (file.size > MAX_UPLOAD_BYTES) { storePushToast("File too large. Max 10 MB.", "error"); return; }
    const mediaType: "image" | "video" = file.type.startsWith("video/") ? "video" : "image";
    setUploadModal({ adId, creativeId, file, previewUrl: URL.createObjectURL(file), mediaType });
  }, [storePushToast]);

  const closeUpload = useCallback(() => {
    setUploadModal((m) => {
      if (m) URL.revokeObjectURL(m.previewUrl);
      return null;
    });
  }, []);

  const confirmUpload = useCallback(async () => {
    if (!uploadModal) return;
    setUploading(true);
    try {
      const key = await saveAdMedia(uploadModal.file);
      patchCreative(uploadModal.adId, uploadModal.creativeId, { media: { type: uploadModal.mediaType, key, name: uploadModal.file.name } });
      reload();
      storePushToast("Creative saved to the ad.");
      closeUpload();
    } catch {
      storePushToast("Couldn't save the file in this browser. Try a smaller file.", "error");
    } finally {
      setUploading(false);
    }
  }, [uploadModal, patchCreative, reload, storePushToast, closeUpload]);

  useEffect(() => {
    // Logged out (e.g. just logged out from this page): go home. Signed in but not an admin: the /admin gate explains.
    if (ready && !currentUser) router.replace("/");
    else if (ready && currentUser?.role !== "admin") router.replace("/admin");
  }, [ready, currentUser, router]);

  useEffect(() => {
    // Unsaved = the draft (ads or placements) differs from what is live.
    setHasUnsaved(
      JSON.stringify(ads) !== JSON.stringify(publishedAds) ||
      JSON.stringify(adPlacements) !== JSON.stringify(publishedPlacements),
    );
  }, [ads, publishedAds, adPlacements, publishedPlacements]);

  if (!ready) return <div className="loading"><div className="spinner" /></div>;
  if (!currentUser || currentUser.role !== "admin") return null;

  const wordSlug = approved[0]?.slug ?? "";

  const pushToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  };

  const doPublish = () => {
    publishPlacements();
    reload();
    setPublishIssues(null);
    pushToast("Changes published!");
  };

  // Check the draft first: errors block, warnings ask for a second look.
  const handleSave = () => {
    if (!hasUnsaved) { pushToast("Nothing to publish. The live site already matches your draft."); return; }
    const issues = validateForPublish(ads, adPlacements);
    if (issues.length === 0) doPublish();
    else setPublishIssues(issues);
  };

  const fixIssue = (adId: string) => {
    setPublishIssues(null);
    openAdEditor(adId);
  };

  const handleCreate = () => {
    if (!newName.trim()) return;
    const id = createAd(newName, newSize);
    setNewName("");
    setNewSize("leaderboard");
    setShowCreator(false);
    // Jump straight to the editor so the creative, link and dates can be filled in.
    setSelectedZoneKey(null);
    setSelectedAdId(id);
    setMobileTab("inspector");
  };

  const openAdEditor = (id: string) => {
    setSelectedAdId(id);
    setMobileTab("inspector");
  };

  const placeWithChecks = (zoneKey: string, adId: string) => {
    const zone = getZone(zoneKey);
    if (zone?.risk === "danger") { setDangerId(adId); setDangerZone(zoneKey); return; }
    placeAd(zoneKey, adId);
    reload();
    if (zone?.risk === "caution") pushToast(`Heads up: "${zone.label}" is near important content.`);
  };

  const handleDrop = (zoneKey: string) => {
    if (!dragId) return;
    const zone = getZone(zoneKey);
    if (zone?.risk === "danger") { setDangerId(dragId); setDangerZone(zoneKey); return; }
    placeWithChecks(zoneKey, dragId);
    setDragId(null);
    setSelectedAdId(null);
    setSelectedZoneKey(zoneKey);
  };

  const handleRemove = (zoneKey: string) => {
    const ids = adPlacements[zoneKey] ?? [];
    if (ids.length > 1) {
      setSelectedAdId(null);
      setSelectedZoneKey(zoneKey);
      setMobileTab("inspector");
      pushToast(`${ids.length} ads rotate here. Remove them one by one in the panel.`);
      return;
    }
    removeAdFromZone(zoneKey);
    reload();
    if (selectedZoneKey === zoneKey) setSelectedZoneKey(null);
  };

  const confirmDanger = () => {
    if (dangerId && dangerZone) {
      placeAd(dangerZone, dangerId);
      reload();
      setSelectedAdId(null);
      setSelectedZoneKey(dangerZone);
    }
    setDangerId(null);
    setDangerZone(null);
    setDragId(null);
  };

  const handleZoneClick = (zoneKey: string) => {
    setSelectedAdId(null);
    setSelectedZoneKey((prev) => (prev === zoneKey ? null : zoneKey));
    setMobileTab("inspector");
    const zone = getZone(zoneKey);
    if (zone && zone.page !== page) setPage(zone.page as PageId);
  };

  const handleDimChange = (ad: Ad, field: "w" | "h", val: number) => {
    const curW = ad.customW ?? SIZE_DEFAULTS[ad.size].w;
    const curH = ad.customH ?? SIZE_DEFAULTS[ad.size].h;
    if (!Number.isFinite(val)) return;
    if (field === "w") updateAd(ad.id, { customW: Math.max(80, Math.min(1200, val)), customH: curH });
    else updateAd(ad.id, { customW: curW, customH: Math.max(30, Math.min(600, val)) });
    reload();
  };

  const applySample = (adId: string, creativeId: string, key: keyof typeof SAMPLE_CREATIVES) => {
    const s = SAMPLE_CREATIVES[key];
    patchCreative(adId, creativeId, { media: { type: "image", url: s.url, name: s.name } });
    reload();
    pushToast(`Applied "${s.name}" sample creative.`);
  };

  const setSchedule = (ad: Ad, on: boolean) => {
    if (on) updateAd(ad.id, { startsAt: ad.startsAt ?? todayISO(), durationDays: ad.durationDays ?? 7 });
    else updateAd(ad.id, { startsAt: undefined, durationDays: undefined });
  };

  const filteredAds = searchQuery.trim()
    ? ads.filter((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()) || a.size.includes(searchQuery.toLowerCase()))
    : ads;

  const currentPagePlacements = Object.entries(adPlacements).filter(([k]) => getZone(k)?.page === page);
  const activePageObj = PAGES.find((p) => p.id === page);

  const selZone = selectedZoneKey ? getZone(selectedZoneKey) : null;
  const zoneAds = selectedZoneKey
    ? (adPlacements[selectedZoneKey] ?? []).map((id) => ads.find((a) => a.id === id)).filter((a): a is Ad => !!a)
    : [];
  const editAd = selectedAdId ? ads.find((a) => a.id === selectedAdId) ?? null : null;

  const placedZonesOf = (adId: string) =>
    Object.entries(adPlacements).filter(([, ids]) => ids.includes(adId)).map(([k]) => k);

  const closeInspector = () => { setSelectedAdId(null); setSelectedZoneKey(null); };

  const window_ = editAd ? adWindow(editAd) : null;
  const fmtDay = (ms: number) => new Date(ms).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="ad-manager">

      {/* ── Page header ── */}
      <div className="am-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Ad Manager</h1>
          <p className="lead">Make an ad, set how long it runs, then place it in one or more slots. Several ads in one slot take turns.</p>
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

      {/* ── Phone tabs ── */}
      <div className="am-mtabs" role="tablist" aria-label="Ad Manager sections">
        {([
          ["library", "Ads"],
          ["preview", "Preview"],
          ["inspector", "Edit"],
        ] as [MobileTab, string][]).map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={mobileTab === t}
            className={`am-mtab${mobileTab === t ? " am-mtab--active" : ""}`}
            onClick={() => setMobileTab(t)}
          >
            {label}
            {t === "library" && <span className="am-mtab-count">{ads.length}</span>}
            {t === "inspector" && (selectedAdId || selectedZoneKey) && <span className="am-mtab-dot" />}
          </button>
        ))}
      </div>

      {/* ── 3-col workspace ── */}
      <div className="am-workspace" data-tab={mobileTab}>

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
              <p className="am-empty">No ads yet. Tap “+ New Ad”, then add the image, link and dates.</p>
            )}
            {ads.length > 0 && filteredAds.length === 0 && (
              <p className="am-empty">No ads match &ldquo;{searchQuery}&rdquo;.</p>
            )}

            <ul className="am-lib-list">
              {filteredAds.map((ad) => {
                const placedCount = placedZonesOf(ad.id).length;
                return (
                  <li
                    key={ad.id}
                    className={`am-lib-item${!ad.active ? " am-lib-item--paused" : ""}${dragId === ad.id ? " am-lib-item--dragging" : ""}${selectedAdId === ad.id ? " am-lib-item--selected" : ""}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", ad.id);
                      e.dataTransfer.effectAllowed = "copy";
                      setDragId(ad.id);
                    }}
                    onDragEnd={() => { if (!dangerZone) setDragId(null); }}
                  >
                    <div className="am-drag-handle" title="Drag onto preview">
                      {Array.from({ length: 6 }).map((_, i) => <span key={i} className="am-drag-dot" />)}
                    </div>
                    <button className="am-lib-main" onClick={() => openAdEditor(ad.id)} title="Edit this ad">
                      <AdThumb ad={ad} />
                      <span className="am-lib-info">
                        <span className="am-lib-name-row">
                          <span className="am-lib-name">{ad.name}</span>
                          <span className={`am-lib-status${ad.active ? " am-lib-status--active" : " am-lib-status--paused"}`}>
                            {ad.active ? "Active" : "Paused"}
                          </span>
                        </span>
                        <span className="am-lib-meta">
                          {(ad.customW ?? SIZE_DEFAULTS[ad.size].w)}×{(ad.customH ?? SIZE_DEFAULTS[ad.size].h)}px
                          {placedCount > 0 && <span className="am-lib-placed"> · {placedCount} slot{placedCount === 1 ? "" : "s"}</span>}
                          {!(ad.creatives ?? []).some((c) => c.media) && <span className="am-lib-placed"> · no picture</span>}
                          {(ad.creatives ?? []).length > 1 && <span className="am-lib-placed"> · {(ad.creatives ?? []).length} pictures</span>}
                        </span>
                        <RunChip ad={ad} />
                      </span>
                    </button>
                    <div className="am-lib-actions">
                      <button className="am-btn-icon" title="Edit" onClick={() => openAdEditor(ad.id)}><IconEdit /></button>
                      <button
                        className={`am-btn-icon${!ad.active ? " am-btn-icon--muted" : ""}`}
                        title={ad.active ? "Pause" : "Activate"}
                        onClick={() => toggleAd(ad.id)}
                      >
                        {ad.active ? <IconPause /> : <IconPlay />}
                      </button>
                      <button
                        className="am-btn-icon am-btn-icon--danger"
                        title="Delete"
                        onClick={() => { deleteAd(ad.id); if (selectedAdId === ad.id) setSelectedAdId(null); reload(); }}
                      ><IconTrash /></button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {ads.length > 0 && (
              <p className="am-library-hint">On a computer, drag a card onto a slot. On a phone, open an ad and use “Add to a slot”.</p>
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

            {editAd ? (
              /* ── Ad editor ── */
              <>
                <div className="am-inspector-header am-inspector-header--filled">
                  <div>
                    <div className="am-inspector-sublabel">Edit ad</div>
                    <div className="am-inspector-title">{editAd.name || "Untitled ad"}</div>
                  </div>
                  <button className="am-deselect-btn" onClick={() => setSelectedAdId(null)} aria-label="Close editor"><IconX /></button>
                </div>
                <div className="am-inspector-body">

                  <div>
                    <label className="am-inspector-label" htmlFor="am-ad-name">Name &amp; size</label>
                    <input
                      id="am-ad-name"
                      className="am-input"
                      style={{ marginTop: 6 }}
                      value={editAd.name}
                      onChange={(e) => updateAd(editAd.id, { name: e.target.value })}
                      placeholder="Ad name"
                    />
                    <select
                      className="am-select"
                      style={{ marginTop: 6 }}
                      value={editAd.size}
                      onChange={(e) => updateAd(editAd.id, { size: e.target.value as AdSize, customW: undefined, customH: undefined })}
                    >
                      {SIZE_OPTS.map((s) => <option key={s} value={s}>{SIZE_LABELS[s]}</option>)}
                    </select>
                    <div className="am-inspector-row" style={{ marginTop: 8 }}>
                      <span className="am-inspector-hint">{editAd.active ? "Switched on" : "Paused: never shows"}</span>
                      <button
                        className={`am-toggle-ad-btn${editAd.active ? " am-toggle-ad-btn--active" : ""}`}
                        onClick={() => toggleAd(editAd.id)}
                      >
                        {editAd.active ? "● Active" : "❚❚ Paused"}
                      </button>
                    </div>
                  </div>

                  {/* Pictures in rotation */}
                  <div className="am-inspector-section">
                    <div className="am-inspector-label">Pictures in this ad ({(editAd.creatives ?? []).length})</div>
                    <p className="am-url-hint" style={{ marginTop: 4 }}>Add as many as you like. Each one has its own link, and visitors see a different picture each time they refresh.</p>
                    <div className="am-creatives">
                      {(editAd.creatives ?? []).map((c, i) => (
                        <div key={c.id} className="am-creative">
                          <div className="am-creative-head">
                            <span className="am-creative-title">Picture {i + 1}</span>
                            <button className="am-clear-media-btn" onClick={() => removeCreative(editAd, c.id)}>Remove</button>
                          </div>
                          {c.media ? (
                            <>
                              <div className="am-media-preview-wrap"><MediaPreview media={c.media} /></div>
                              {c.media.name && <p className="am-url-hint">{c.media.name} · saved in this browser</p>}
                              <label className="am-upload-label am-upload-label--sm">
                                Replace file
                                <input type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => handleFileChange(editAd.id, c.id, e)} />
                              </label>
                            </>
                          ) : (
                            <label className="am-upload-label">
                              Upload image, GIF or video
                              <div className="am-upload-sub">PNG, JPG, GIF, SVG, MP4, WebM · max 10 MB</div>
                              <input type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => handleFileChange(editAd.id, c.id, e)} />
                            </label>
                          )}
                          <div className="am-sample-grid" style={{ marginTop: 8 }}>
                            {(Object.entries(SAMPLE_CREATIVES) as [keyof typeof SAMPLE_CREATIVES, typeof SAMPLE_CREATIVES[keyof typeof SAMPLE_CREATIVES]][]).map(([key, smp]) => (
                              <button
                                key={key}
                                className="am-sample-btn"
                                style={{ background: smp.color + "55" }}
                                onClick={() => applySample(editAd.id, c.id, key)}
                              >{smp.name}</button>
                            ))}
                          </div>
                          <label className="am-dim-label" htmlFor={`am-url-${c.id}`} style={{ marginTop: 10 }}>Opens this link when clicked</label>
                          <input
                            id={`am-url-${c.id}`}
                            type="url"
                            inputMode="url"
                            className="am-url-input"
                            placeholder="https://example.com"
                            value={c.linkUrl ?? ""}
                            onChange={(e) => patchCreative(editAd.id, c.id, { linkUrl: e.target.value.trim() || undefined })}
                          />
                          {c.linkUrl && !toSafeUrl(c.linkUrl) && (
                            <p className="am-url-hint am-url-hint--bad">Enter a web address like https://example.com</p>
                          )}
                        </div>
                      ))}
                    </div>
                    <button className="am-add-creative" onClick={() => addCreative(editAd)}>+ Add {(editAd.creatives ?? []).length ? "another" : "a"} picture</button>
                    <p className="am-url-hint">Links open in a new tab after you publish.</p>
                  </div>

                  {/* Schedule */}
                  <div className="am-inspector-section">
                    <div className="am-inspector-label">How long it runs</div>
                    <label className="am-sched-toggle">
                      <input
                        type="checkbox"
                        checked={!!editAd.durationDays}
                        onChange={(e) => setSchedule(editAd, e.target.checked)}
                        style={{ accentColor: "var(--accent)" }}
                      />
                      Show for a set number of days
                    </label>
                    {editAd.durationDays ? (
                      <>
                        <div className="am-dim-grid" style={{ marginTop: 8 }}>
                          <div>
                            <label className="am-dim-label" htmlFor="am-ad-start">Starts</label>
                            <input
                              id="am-ad-start"
                              type="date"
                              className="am-dim-input"
                              value={editAd.startsAt ?? ""}
                              onChange={(e) => { if (e.target.value) updateAd(editAd.id, { startsAt: e.target.value }); }}
                            />
                          </div>
                          <div>
                            <label className="am-dim-label" htmlFor="am-ad-days">Days</label>
                            <input
                              id="am-ad-days"
                              type="number"
                              inputMode="numeric"
                              className="am-dim-input"
                              min={1}
                              max={365}
                              value={editAd.durationDays}
                              onChange={(e) => {
                                const n = Math.floor(Number(e.target.value));
                                if (Number.isFinite(n) && n >= 1) updateAd(editAd.id, { durationDays: Math.min(365, n) });
                              }}
                            />
                          </div>
                        </div>
                        <div className="am-preset-pills" style={{ marginTop: 8 }}>
                          {[7, 14, 30].map((d) => (
                            <button key={d} className="am-preset-pill" onClick={() => updateAd(editAd.id, { durationDays: d })}>{d} days</button>
                          ))}
                        </div>
                        <p className={`am-run-line am-run-line--${adRunStatus(editAd).state}`}>
                          {adRunStatus(editAd).label}
                          {window_ && <span> · {fmtDay(window_.start)} to {fmtDay(window_.end - 86_400_000)}</span>}
                        </p>
                        <p className="am-url-hint">Outside these dates the ad is hidden on the site and its slot stays empty. Publish to apply.</p>
                      </>
                    ) : (
                      <p className="am-url-hint">Off: the ad runs until you pause or delete it.</p>
                    )}
                  </div>

                  {/* Dimensions */}
                  <div className="am-inspector-section">
                    <div className="am-inspector-label">Dimensions</div>
                    <div className="am-dim-grid" style={{ marginTop: 8 }}>
                      <div>
                        <label className="am-dim-label" htmlFor="am-ad-w">Width (px)</label>
                        <input id="am-ad-w" type="number" inputMode="numeric" className="am-dim-input" min={80} max={1200}
                          value={editAd.customW ?? SIZE_DEFAULTS[editAd.size].w}
                          onChange={(e) => handleDimChange(editAd, "w", Number(e.target.value))} />
                      </div>
                      <div>
                        <label className="am-dim-label" htmlFor="am-ad-h">Height (px)</label>
                        <input id="am-ad-h" type="number" inputMode="numeric" className="am-dim-input" min={30} max={600}
                          value={editAd.customH ?? SIZE_DEFAULTS[editAd.size].h}
                          onChange={(e) => handleDimChange(editAd, "h", Number(e.target.value))} />
                      </div>
                    </div>
                    <div className="am-preset-pills" style={{ marginTop: 8 }}>
                      {SIZE_PRESETS.map((p) => (
                        <button key={p.label} className="am-preset-pill"
                          onClick={() => { updateAd(editAd.id, { customW: p.w, customH: p.h }); reload(); }}>{p.label}</button>
                      ))}
                    </div>
                  </div>

                  {/* Placement */}
                  <div className="am-inspector-section">
                    <div className="am-inspector-label">Where it shows</div>
                    {placedZonesOf(editAd.id).length === 0 ? (
                      <p className="am-url-hint">Not placed anywhere yet.</p>
                    ) : (
                      <ul className="am-placed-list">
                        {placedZonesOf(editAd.id).map((zk) => {
                          const z = getZone(zk);
                          if (!z) return null;
                          return (
                            <li key={zk} className="am-placed-item">
                              <button
                                className="am-placed-go"
                                onClick={() => { setSelectedAdId(null); setSelectedZoneKey(zk); setPage(z.page as PageId); }}
                              >
                                <span className="am-placed-page">{PAGES.find((p) => p.id === z.page)?.label}</span>
                                {z.label}
                              </button>
                              <button
                                className="am-btn-icon"
                                title="Remove from this slot"
                                aria-label={`Remove from ${z.label}`}
                                onClick={() => { removeAdFromZone(zk, editAd.id); reload(); }}
                              ><IconX /></button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <select
                      className="am-select"
                      style={{ marginTop: 8 }}
                      value=""
                      onChange={(e) => {
                        const zk = e.target.value;
                        if (!zk) return;
                        placeWithChecks(zk, editAd.id);
                      }}
                      aria-label="Add to a slot"
                    >
                      <option value="">+ Add to a slot…</option>
                      {PAGES.map((p) => {
                        const free = AD_ZONES.filter((z) => z.page === p.id && !placedZonesOf(editAd.id).includes(z.key));
                        if (free.length === 0) return null;
                        return (
                          <optgroup key={p.id} label={p.label}>
                            {free.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}
                          </optgroup>
                        );
                      })}
                    </select>
                    <p className="am-url-hint">Put the same ad in as many slots as you like, or put several ads in one slot to rotate them.</p>
                  </div>

                  <button
                    className="am-remove-btn"
                    onClick={() => { deleteAd(editAd.id); setSelectedAdId(null); reload(); }}
                  >
                    Delete this ad
                  </button>
                </div>
              </>
            ) : selZone ? (
              /* ── Slot panel ── */
              <>
                <div className={`am-inspector-header ${zoneAds.length ? "am-inspector-header--filled" : "am-inspector-header--empty"}`}>
                  <div>
                    <div className="am-inspector-sublabel">{PAGES.find((p) => p.id === selZone.page)?.label} · {zoneAds.length ? "Slot" : "Empty slot"}</div>
                    <div className="am-inspector-title">{selZone.label}</div>
                  </div>
                  <button className="am-deselect-btn" onClick={closeInspector} aria-label="Close"><IconX /></button>
                </div>
                <div className="am-inspector-body">
                  {zoneAds.length > 0 && (
                    <div>
                      <div className="am-inspector-label">In rotation ({zoneAds.length})</div>
                      <ul className="am-zone-ads">
                        {zoneAds.map((ad) => (
                          <li key={ad.id} className="am-zone-ad">
                            <AdThumb ad={ad} />
                            <span className="am-zone-ad-info">
                              <span className="am-zone-ad-name">{ad.name}</span>
                              <span className="am-zone-ad-meta">
                                {ad.active ? "Active" : "Paused"}
                                {adRunStatus(ad).state !== "always" && <> · {adRunStatus(ad).label}</>}
                              </span>
                            </span>
                            <button className="am-btn-icon" title="Edit ad" aria-label={`Edit ${ad.name}`} onClick={() => openAdEditor(ad.id)}><IconEdit /></button>
                            <button
                              className="am-btn-icon am-btn-icon--danger"
                              title="Remove from slot"
                              aria-label={`Remove ${ad.name} from slot`}
                              onClick={() => { removeAdFromZone(selZone.key, ad.id); reload(); }}
                            ><IconX /></button>
                          </li>
                        ))}
                      </ul>
                      <p className="am-url-hint">
                        {zoneAds.length > 1
                          ? "Visitors see one of these at random, and a different one each time they refresh."
                          : "Add more ads below to rotate them in this slot."}
                      </p>
                    </div>
                  )}

                  <div>
                    <div className="am-inspector-label">{zoneAds.length ? "Add another ad" : "Quick assign from library"}</div>
                    {ads.filter((a) => !zoneAds.some((z) => z.id === a.id)).length === 0 ? (
                      <p className="am-empty" style={{ textAlign: "left" }}>
                        {ads.length === 0 ? "No ads in library yet." : "Every ad is already in this slot."}
                      </p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                        {ads.filter((a) => !zoneAds.some((z) => z.id === a.id)).map((ad) => (
                          <button key={ad.id} className="am-assign-card" onClick={() => placeWithChecks(selZone.key, ad.id)}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: "0.82rem" }}>{ad.name}</div>
                              <div style={{ fontSize: "0.72rem", color: "var(--ink)" }}>{ad.customW ?? SIZE_DEFAULTS[ad.size].w}×{ad.customH ?? SIZE_DEFAULTS[ad.size].h}px</div>
                            </div>
                            <span className="am-assign-place-btn">Place</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              /* ── Page summary ── */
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
                        Tap a dashed slot in the preview, or open an ad and use “Add to a slot”.
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {currentPagePlacements.map(([zKey, ids]) => {
                        const zone = getZone(zKey);
                        const zAds = ids.map((id) => ads.find((a) => a.id === id)).filter((a): a is Ad => !!a);
                        if (!zone || zAds.length === 0) return null;
                        return (
                          <button key={zKey} className="am-slot-summary" onClick={() => handleZoneClick(zKey)}>
                            <div>
                              <div style={{ fontSize: "0.68rem", fontWeight: 600, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{zone.label}</div>
                              <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{zAds.map((a) => a.name).join(", ")}</div>
                              <div style={{ fontSize: "0.72rem", color: "var(--ink)" }}>
                                {zAds.length > 1 ? `${zAds.length} ads rotating` : "1 ad"}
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
                    Tap an ad in the library to edit its image, link and run dates. Put two or more ads in one slot and each page refresh shows a different one.
                  </div>
                </div>
              </>
            )}

          </div>
        </aside>

      </div>{/* am-workspace */}

      {/* Modals */}
      {publishIssues && typeof document !== "undefined" && (() => {
        const errors = publishIssues.filter((i) => i.level === "error");
        const warnings = publishIssues.filter((i) => i.level === "warning");
        return createPortal(
          <div className="am-modal-bg" onClick={() => setPublishIssues(null)}>
            <div className="am-modal am-publish-modal" role="dialog" aria-modal="true" aria-labelledby="am-pub-title" onClick={(e) => e.stopPropagation()}>
              <h2 id="am-pub-title">{errors.length ? "Fix these before publishing" : "Publish with warnings?"}</h2>
              <p>
                {errors.length
                  ? `${errors.length} problem${errors.length === 1 ? "" : "s"} would show broken ads on the live site.`
                  : "Nothing is broken, but check these first."}
              </p>
              <ul className="am-issues">
                {[...errors, ...warnings].map((i, n) => (
                  <li key={n} className={`am-issue am-issue--${i.level}`}>
                    <span className="am-issue-tag">{i.level === "error" ? "Fix" : "Heads up"}</span>
                    <span className="am-issue-text"><b>{i.adName}:</b> {i.message}</span>
                    <button className="am-issue-go" onClick={() => fixIssue(i.adId)}>Open</button>
                  </li>
                ))}
              </ul>
              <div className="am-modal-actions">
                {errors.length === 0 && <button className="btn btn-primary" onClick={doPublish}>Publish anyway</button>}
                <button className="btn btn-line" onClick={() => setPublishIssues(null)}>{errors.length ? "Close" : "Go back"}</button>
              </div>
            </div>
          </div>,
          document.body,
        );
      })()}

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
        <div className="am-modal-bg" onClick={() => { if (!uploading) closeUpload(); }}>
          <div className="am-modal am-upload-modal" onClick={(e) => e.stopPropagation()}>
            <h2>Preview</h2>
            <div className="am-upload-preview">
              {uploadModal.mediaType === "video"
                ? <video src={uploadModal.previewUrl} controls muted className="am-upload-media" />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={uploadModal.previewUrl} alt="Ad preview" className="am-upload-media" />
              }
            </div>
            <p className="am-upload-meta">{uploadModal.file.name} · {formatFileSize(uploadModal.file.size)}</p>
            <div className="am-modal-actions">
              <button className="btn btn-primary btn-sm" onClick={confirmUpload} disabled={uploading}>{uploading ? "Saving…" : "Save to ad"}</button>
              <button className="btn btn-line btn-sm" onClick={closeUpload} disabled={uploading}>Cancel</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Phone: publish bar pinned to the bottom of the screen (the header copy is hidden there). */}
      <div className="am-actionbar">
        {hasUnsaved && (
          <span className="am-unsaved-pill"><span className="am-unsaved-dot" />Unsaved</span>
        )}
        <button className="am-publish-btn" onClick={handleSave}><IconCheck /> Publish Changes</button>
      </div>

      {toast && <div className="am-toast">{toast}</div>}
    </div>
  );
}
