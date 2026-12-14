"use client";

import { useStore } from "@/lib/store";

export default function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} className={`toast ${t.tone}`} onClick={() => dismissToast(t.id)}>
          <span>{t.tone === "ok" ? "✓" : "!"}</span>
          {t.message}
        </button>
      ))}
    </div>
  );
}
