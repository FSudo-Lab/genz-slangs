import type { ReactNode } from "react";

/** template.tsx re-mounts on every navigation, so each page gets a soft fade-up entrance. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page">{children}</div>;
}
