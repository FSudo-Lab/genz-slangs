"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/store";
import AdMediaView from "@/components/AdMediaView";
import { useAdMediaUrl } from "@/lib/adMedia";
import type { Ad, AdCreative } from "@/lib/types";
import { toSafeUrl } from "@/lib/utils";
import { sizeLabel, slotSize } from "@/lib/adZones";

interface AdSlotProps {
  zone: string;
}

interface Pick { key: string; ad: Ad; creative: AdCreative | null }

/** With two or more ads (or pictures) in one slot, they take turns this often. */
const ROTATE_MS = 10_000;

function rememberLast(zone: string, key: string) {
  try {
    localStorage.setItem(`gen-archives:adlast:${zone}`, key);
  } catch {
    /* private mode */
  }
}

/** Every ad in the zone contributes one entry per picture; an ad with no picture yet shows the placeholder. */
function expand(ads: Ad[]): Pick[] {
  return ads.flatMap<Pick>((ad) => {
    const cs = ad.creatives ?? [];
    return cs.length ? cs.map((c) => ({ key: `${ad.id}:${c.id}`, ad, creative: c })) : [{ key: `${ad.id}:`, ad, creative: null }];
  });
}

/**
 * Pick which picture (with its own link) to show. Random on every page load, but never the
 * one this browser saw last time in this zone, when there is more than one to choose from.
 */
function pickOne(zone: string, picks: Pick[]): Pick | null {
  if (picks.length === 0) return null;
  if (picks.length === 1) return picks[0];
  const key = `gen-archives:adlast:${zone}`;
  let last = "";
  try {
    last = localStorage.getItem(key) ?? "";
  } catch {
    /* private mode */
  }
  const pool = picks.filter((p) => p.key !== last);
  const list = pool.length ? pool : picks;
  const chosen = list[Math.floor(Math.random() * list.length)];
  rememberLast(zone, chosen.key);
  return chosen;
}

export default function AdSlot({ zone }: AdSlotProps) {
  const { ready, getZoneAds } = useStore();
  // The Ad Manager preview iframe loads pages with ?adPreview=1 to show unpublished placements.
  const draft = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("adPreview");
  const picks = expand(getZoneAds(zone, draft));
  const candidateKey = picks.map((p) => p.key).join("|");

  // Choose once per page load, and again only if the set of eligible pictures changes.
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    setPickedKey((draft ? picks[0] : pickOne(zone, picks))?.key ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zone, candidateKey, draft]);

  // Take turns: every 10 s show the next ad in the slot. Hovering does NOT pause it (the slot is
  // big, so the pointer often rests on it while reading). It only waits while the tab is hidden
  // or the ad has keyboard focus, checked at each turn so nothing can get stuck "paused".
  const slotRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!ready || picks.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden || slotRef.current?.matches(":focus-visible")) return;
      setPickedKey((current) => {
        const index = picks.findIndex((p) => p.key === current);
        const next = picks[(index + 1) % picks.length];
        if (!draft) rememberLast(zone, next.key);
        return next.key;
      });
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zone, candidateKey, draft]);

  const picked = picks.find((p) => p.key === pickedKey) ?? null;
  const ad = picked?.ad ?? null;
  const creative = picked?.creative ?? null;
  const mediaUrl = useAdMediaUrl(creative?.media);

  // Wait for the saved data so a slot doesn't flash the placeholder before its ad loads.
  if (!ready) return null;

  // The slot is always on the page at its fixed size; with no live ad it shows the placeholder.
  // Old per-ad sizes (size/customW/customH) are ignored: the slot decides.
  const dims = slotSize(zone);
  const { w, h } = dims;
  const label = sizeLabel(dims);
  const shape = w / h > 2 ? "wide" : "box";
  const hasMedia = !!creative?.media && !!mediaUrl;
  const href = toSafeUrl(creative?.linkUrl);

  const className = `ad-slot ad-slot--${shape}${hasMedia ? " ad-slot--has-media" : ""}${href ? " ad-slot--link" : ""}`;
  // Width caps at the slot size; height follows the slot's shape, so it scales down evenly on phones.
  const style = { "--ad-w": `${w}px`, "--ad-ratio": `${w} / ${h}` } as CSSProperties;
  const fit = { width: "100%", height: "100%", objectFit: "contain", display: "block" } as CSSProperties;

  const content = hasMedia ? (
    <AdMediaView key={mediaUrl!} type={creative!.media!.type} src={mediaUrl!} alt="Advertisement" style={fit} />
  ) : (
    <>
      <span className="ad-slot__label">Ad</span>
      <p className="ad-slot__cta">Put Your Ad Here</p>
      {/* Inside a linked slot the email is plain text: links can't be nested. */}
      {href ? (
        <span className="ad-slot__email">ads@genarchives.com</span>
      ) : (
        <a href="mailto:ads@genarchives.com" className="ad-slot__email" aria-label="Contact us about advertising">
          ads@genarchives.com
        </a>
      )}
      <span className="ad-slot__size">{label}</span>
    </>
  );

  // A destination link makes the whole slot clickable; it opens in a new tab.
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={className}
        style={style}
        aria-label={`Advertisement: ${ad?.name ?? "sponsored"}`}
        ref={(el) => { slotRef.current = el; }}
      >
        {content}
      </a>
    );
  }

  return (
    <div className={className} style={style} aria-label="Advertisement" role="complementary" ref={(el) => { slotRef.current = el; }}>
      {content}
    </div>
  );
}
