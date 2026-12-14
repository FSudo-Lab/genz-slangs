import type { Ad } from "./types";

const DAY = 86_400_000;

export type AdRunState = "always" | "scheduled" | "live" | "ended";
export interface AdRunStatus {
  state: AdRunState;
  label: string;
}

/** "2026-12-10" → local midnight of that day, or null when malformed. */
export function parseLocalDate(value: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function todayISO(now = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** The run window in ms: start is inclusive, end is exclusive. null = no time limit. */
export function adWindow(ad: Pick<Ad, "startsAt" | "durationDays">): { start: number; end: number } | null {
  const start = parseLocalDate(ad.startsAt);
  const days = ad.durationDays;
  if (!start || !days || days < 1) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + Math.floor(days)); // calendar days, so DST shifts don't cut a day short
  return { start: start.getTime(), end: end.getTime() };
}

export function isInRunWindow(ad: Pick<Ad, "startsAt" | "durationDays">, now = Date.now()): boolean {
  const w = adWindow(ad);
  return !w || (now >= w.start && now < w.end);
}

/** Live on the public site: switched on AND inside its run window. */
export function isAdLive(ad: Ad, now = Date.now()): boolean {
  return ad.active && isInRunWindow(ad, now);
}

const fmt = (ms: number) => new Date(ms).toLocaleDateString("en", { month: "short", day: "numeric" });

export function adRunStatus(ad: Pick<Ad, "startsAt" | "durationDays">, now = Date.now()): AdRunStatus {
  const w = adWindow(ad);
  if (!w) return { state: "always", label: "No end date" };
  if (now < w.start) return { state: "scheduled", label: `Starts ${fmt(w.start)}` };
  if (now >= w.end) return { state: "ended", label: `Ended ${fmt(w.end - DAY)}` };
  const left = Math.ceil((w.end - now) / DAY);
  return { state: "live", label: `${left} ${left === 1 ? "day" : "days"} left` };
}
