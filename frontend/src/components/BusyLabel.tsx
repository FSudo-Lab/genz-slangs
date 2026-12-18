import type { ReactNode } from "react";

/**
 * Button content that turns into a spinner and a short "…ing" label while the server works.
 * Put it inside a button that also gets disabled={busy} and aria-busy={busy}; globals.css then lightens the button.
 */
export default function BusyLabel({ busy, text, children }: { busy: boolean; text: string; children: ReactNode }) {
  if (!busy) return <>{children}</>;
  return (
    <>
      <span className="btn-spinner" aria-hidden="true" />
      {text}
    </>
  );
}
