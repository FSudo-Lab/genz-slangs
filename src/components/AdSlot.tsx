"use client";

import type { CSSProperties } from "react";
import { useStore } from "@/lib/store";
import type { AdSize } from "@/lib/types";
import { toSafeUrl } from "@/lib/utils";

const SIZE_DIMS: Record<AdSize, { w: number; h: number; label: string }> = {
  leaderboard: { w: 728, h: 90,  label: "728 × 90" },
  rectangle:   { w: 300, h: 250, label: "300 × 250" },
  banner:      { w: 468, h: 60,  label: "468 × 60"  },
};

interface AdSlotProps {
  zone: string;
}

export default function AdSlot({ zone }: AdSlotProps) {
  const { getZoneAd, getZoneMedia, getZoneLink } = useStore();
  // The Ad Manager preview iframe loads pages with ?adPreview=1 to show unpublished placements.
  const draft = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("adPreview");
  const ad = getZoneAd(zone, draft);
  if (!ad) return null;

  const preset = SIZE_DIMS[ad.size];
  const w = ad.customW ?? preset.w;
  const h = ad.customH ?? preset.h;
  const label = `${w} × ${h}`;
  const media = getZoneMedia(zone);
  const href = toSafeUrl(getZoneLink(zone, draft));

  const className = `ad-slot ad-slot--${ad.size}${media ? " ad-slot--has-media" : ""}${href ? " ad-slot--link" : ""}`;
  const style = { "--ad-w": `${w}px`, "--ad-h": `${h}px` } as CSSProperties;

  const content = media ? (
    media.mediaType === "video" ? (
      <video
        src={media.mediaUrl}
        autoPlay muted loop playsInline
        style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
      />
    ) : (
      <img
        src={media.mediaUrl}
        alt="Advertisement"
        style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
      />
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

  // A published destination link makes the whole slot clickable; it opens in a new tab.
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={className}
        style={style}
        aria-label={`Advertisement: ${ad.name}`}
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
