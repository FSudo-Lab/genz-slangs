import type { CSSProperties } from "react";

/**
 * Gen Archives wordmark. Text only: no image logo.
 * variant is kept so existing callers keep working ("dark" is unused in the paper theme).
 */
type Props = { variant?: "light" | "dark"; height?: number; className?: string; style?: CSSProperties };

export default function Logo({ height = 40, className, style }: Props) {
  return (
    <span className={`logo wordmark ${className ?? ""}`} style={{ fontSize: Math.round(height * 0.55), ...style }}>
      Gen Archives
    </span>
  );
}
