"use client";

import type { CSSProperties } from "react";
import { useStore } from "@/lib/store";
import type { AdSize } from "@/lib/types";

const SIZE_DIMS: Record<AdSize, { w: number; h: number; label: string }> = {
  leaderboard: { w: 728, h: 90,  label: "728 × 90" },
  rectangle:   { w: 300, h: 250, label: "300 × 250" },
  banner:      { w: 468, h: 60,  label: "468 × 60"  },
};

interface AdSlotProps {
  zone: string;
}

export default function AdSlot({ zone }: AdSlotProps) {
  const { getZoneAd, getZoneMedia } = useStore();
  const ad = getZoneAd(zone);
  if (!ad) return null;

  const preset = SIZE_DIMS[ad.size];
  const w = ad.customW ?? preset.w;
  const h = ad.customH ?? preset.h;
  const label = `${w} × ${h}`;
  const media = getZoneMedia(zone);

  return (
    <div
      className={`ad-slot ad-slot--${ad.size}${media ? " ad-slot--has-media" : ""}`}
      style={{ "--ad-w": `${w}px`, "--ad-h": `${h}px` } as CSSProperties}
      aria-label="Advertisement"
      role="complementary"
    >
      {media ? (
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
          <a href="mailto:ads@genzarchives.com" className="ad-slot__email" aria-label="Contact us about advertising">
            ads@genzarchives.com
          </a>
          <span className="ad-slot__size">{label}</span>
        </>
      )}
    </div>
  );
}
