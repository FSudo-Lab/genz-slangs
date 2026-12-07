"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/store";
import { useAdMediaUrl } from "@/lib/adMedia";
import type { Ad, AdCreative, AdSize } from "@/lib/types";
import { toSafeUrl } from "@/lib/utils";
import { defaultSlotSize } from "@/lib/adZones";

const SIZE_DIMS: Record<AdSize, { w: number; h: number; label: string }> = {
  leaderboard: { w: 728, h: 90,  label: "728 × 90" },
  rectangle:   { w: 300, h: 250, label: "300 × 250" },
  banner:      { w: 468, h: 60,  label: "468 × 60"  },
};

interface AdSlotProps {
  zone: string;
}

interface Pick { key: string; ad: Ad; creative: AdCreative | null }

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
  try {
    localStorage.setItem(key, chosen.key);
  } catch {
    /* ignore */
  }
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

  const picked = picks.find((p) => p.key === pickedKey) ?? null;
  const ad = picked?.ad ?? null;
  const creative = picked?.creative ?? null;
  const mediaUrl = useAdMediaUrl(creative?.media);

  // Wait for the saved data so a slot doesn't flash the placeholder before its ad loads.
  if (!ready) return null;

  // The slot is always on the page: with no live ad it shows the placeholder at the slot's default size.
  const size: AdSize = ad?.size ?? defaultSlotSize(zone);
  const preset = SIZE_DIMS[size];
  const w = ad?.customW ?? preset.w;
  const h = ad?.customH ?? preset.h;
  const label = `${w} × ${h}`;
  const hasMedia = !!creative?.media && !!mediaUrl;
  const href = toSafeUrl(creative?.linkUrl);

  const className = `ad-slot ad-slot--${size}${hasMedia ? " ad-slot--has-media" : ""}${href ? " ad-slot--link" : ""}`;
  const style = { "--ad-w": `${w}px`, "--ad-h": `${h}px` } as CSSProperties;
  const fit = { width: "100%", height: "100%", objectFit: "contain", display: "block" } as CSSProperties;

  const content = hasMedia ? (
    creative!.media!.type === "video" ? (
      <video src={mediaUrl!} autoPlay muted loop playsInline style={fit} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={mediaUrl!} alt="Advertisement" style={fit} />
    )
  ) : (
    <>
      <span className="ad-slot__label">Ad</span>
      <p className="ad-slot__cta">Put Your Ad Here</p>
      {/* Inside a linked slot the email is plain text: links can't be nested. */}
      {href ? (
        <span className="ad-slot__email">ads@genzarchives.com</span>
      ) : (
        <a href="mailto:ads@genzarchives.com" className="ad-slot__email" aria-label="Contact us about advertising">
          ads@genzarchives.com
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
      >
        {content}
      </a>
    );
  }

  return (
    <div className={className} style={style} aria-label="Advertisement" role="complementary">
      {content}
    </div>
  );
}
