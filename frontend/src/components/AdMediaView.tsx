"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

interface AdMediaViewProps {
  type: "image" | "video";
  src: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  /** Video only: show the player controls (admin preview) instead of autoplaying silently (live slots). */
  controls?: boolean;
}

/**
 * An ad picture or video with a spinner until it has loaded, so a slow download never looks like an empty slot.
 * Give it key={src} so a new file starts in the loading state again.
 */
export default function AdMediaView({ type, src, alt = "", className, style, controls }: AdMediaViewProps) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // A cached image can finish before React attaches onLoad.
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) setLoaded(true);
  }, []);

  const done = () => setLoaded(true);

  return (
    <span className="ad-media" data-loaded={loaded ? "" : undefined}>
      {!loaded && <span className="ad-media__spinner" role="status" aria-label="Loading ad" />}
      {type === "video" ? (
        controls ? (
          <video src={src} className={className} style={style} muted controls preload="metadata" onLoadedMetadata={done} onError={done} />
        ) : (
          <video src={src} className={className} style={style} autoPlay muted loop playsInline onLoadedData={done} onError={done} />
        )
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={imgRef} src={src} alt={alt} className={className} style={style} onLoad={done} onError={done} />
      )}
    </span>
  );
}
