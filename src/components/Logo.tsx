import type { CSSProperties } from "react";

/**
 * Gen Archives logo (image supplied by Sir Fernando, GA-10).
 * The artwork has neon colors made for dark backgrounds, so it always sits on an ink badge.
 * variant "light": ink badge (for the paper navbar and footer).
 * variant "dark": ink badge with a paper outline (for the blue auth stage).
 */
type Props = { variant?: "light" | "dark"; height?: number; className?: string; style?: CSSProperties };

export default function Logo({ variant = "light", height = 40, className, style }: Props) {
  return (
    <span className={`logo logo-badge ${variant === "dark" ? "on-dark" : ""} ${className ?? ""}`} style={{ height, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/gen-archives-logo.png" alt="Gen Archives" width={720} height={397} draggable={false} />
    </span>
  );
}
