import type { CSSProperties } from "react";

/**
 * System logo image (transparent background).
 * variant is kept so existing callers keep working.
 */
type Props = { variant?: "light" | "dark"; height?: number; className?: string; style?: CSSProperties };

export default function Logo({ height = 40, className, style }: Props) {
  return (
    <img
      src="/genslangs-logo.png"
      alt="GenSlangs"
      height={height}
      className={`logo logo-img ${className ?? ""}`}
      style={{ height, width: "auto", ...style }}
    />
  );
}
