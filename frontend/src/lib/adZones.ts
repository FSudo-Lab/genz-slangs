import type { AdSize } from "./types";

export type ZoneRisk = "safe" | "caution" | "danger";
export type PageId = "home" | "archive" | "word" | "leaderboard";

export interface AdZone {
  key: string;
  page: PageId;
  label: string;
  risk: ZoneRisk;
  note: string;
  heightOnly?: boolean;
}

export type WireframeBlock =
  | { type: "section"; label: string; height: number; bg?: string }
  | { type: "zone"; zoneKey: string };

export const AD_ZONES: AdZone[] = [
  // Home page
  { key: "home:hero-bottom",    page: "home",    label: "Below Hero",           risk: "caution", note: "Visible on first load — may push stats below the fold on smaller screens." },
  // Archive page
  { key: "archive:above-grid",  page: "archive", label: "Above Results Grid",   risk: "caution", note: "Between filters and results. Users scan this area quickly — could be overlooked or mistaken for a result." },
  { key: "archive:below-grid",  page: "archive", label: "Below Results Grid",   risk: "safe",    note: "After all results, before the footer. Very low disruption." },
  { key: "archive:sidebar",     page: "archive", label: "Side Banner",          risk: "safe",    note: "Fixed-width right sidebar. Width is locked; only height is adjustable.", heightOnly: true },
  // Leaderboard page
  { key: "leaderboard:above-podium", page: "leaderboard", label: "Above Podium",    risk: "safe",    note: "Between the tab switcher and the top-3 podium. Good visibility, low disruption." },
  { key: "leaderboard:below-list",   page: "leaderboard", label: "Below Rankings",  risk: "safe",    note: "After the full top-10 list, before the footer. Very low disruption." },
  // Word page
  { key: "word:below-hero",     page: "word",    label: "Below Word Hero",      risk: "danger",  note: "Directly under the main definition. Users are still reading — high disruption risk and may hurt SEO." },
  { key: "word:below-details",  page: "word",    label: "Below Details",        risk: "safe",    note: "Between the detail panel and related words. Good placement." },
  { key: "word:below-related",  page: "word",    label: "Below Related Words",  risk: "safe",    note: "After related chips, before prev/next navigation. Minimal disruption." },
];

export const PAGE_WIREFRAMES: Record<PageId, WireframeBlock[]> = {
  leaderboard: [
    { type: "section", label: "🧭 Navbar",                            height: 36, bg: "#1b1cc4" },
    { type: "section", label: "🏆 Top 10 — tabs",                    height: 60 },
    { type: "zone",    zoneKey: "leaderboard:above-podium" },
    { type: "section", label: "🥇 Podium (top 3)",                   height: 100 },
    { type: "section", label: "📋 Rankings list (4–10)",             height: 120 },
    { type: "zone",    zoneKey: "leaderboard:below-list" },
    { type: "section", label: "Footer",                               height: 36, bg: "#0d0b1f" },
  ],
  home: [
    { type: "section", label: "🧭 Navbar",                            height: 36, bg: "#1b1cc4" },
    { type: "section", label: "🏠 Hero — title, search, stats",       height: 110, bg: "#2a2bf0" },
    { type: "zone",    zoneKey: "home:hero-bottom" },
    { type: "section", label: "🔥 Trending Right Now (6 cards)",      height: 80 },
    { type: "section", label: "📋 How It Works (3 steps)",            height: 60 },
    { type: "section", label: "🏆 Top Contributors",                  height: 60 },
    { type: "section", label: "🎯 Submit CTA Band",                   height: 56, bg: "#ff7ac6" },
    { type: "section", label: "Footer",                               height: 36, bg: "#0d0b1f" },
  ],
  archive: [
    { type: "section", label: "🧭 Navbar",                            height: 36, bg: "#1b1cc4" },
    { type: "section", label: "🔍 Search bar + Sort + Filters",       height: 90 },
    { type: "zone",    zoneKey: "archive:above-grid" },
    { type: "section", label: "📦 Results Grid — all words",          height: 160 },
    { type: "zone",    zoneKey: "archive:below-grid" },
    { type: "section", label: "Footer",                               height: 36, bg: "#0d0b1f" },
  ],
  word: [
    { type: "section", label: "🧭 Navbar",                            height: 36, bg: "#1b1cc4" },
    { type: "section", label: "← All words (back link)",             height: 30 },
    { type: "section", label: "📝 Word Hero — title, meaning, actions", height: 100 },
    { type: "zone",    zoneKey: "word:below-hero" },
    { type: "section", label: "📋 Detail Grid — usage + meta panel", height: 100 },
    { type: "zone",    zoneKey: "word:below-details" },
    { type: "section", label: "🔗 More in category (chips)",          height: 44 },
    { type: "zone",    zoneKey: "word:below-related" },
    { type: "section", label: "⬅️ ➡️ Prev / Next navigation",        height: 44 },
    { type: "section", label: "Footer",                               height: 36, bg: "#0d0b1f" },
  ],
};

export function getZone(key: string): AdZone | undefined {
  return AD_ZONES.find((z) => z.key === key);
}

/**
 * Every slot has one fixed size. Ads are not resized per ad: an uploaded picture is fitted
 * into its slot without stretching or cropping. No size is agreed with advertisers yet, so
 * these are standard IAB sizes picked to stay readable:
 * - Wide slots use the 970 × 250 billboard. It scales down evenly on phones (about 345 × 89 at 375 px),
 *   where the old 728 × 90 shrank to about 43 px tall and was hard to see.
 * - The archive side slot uses the 300 × 250 medium rectangle.
 */
export interface SlotSize {
  w: number;
  h: number;
  name: string;
}

export const WIDE_SLOT: SlotSize = { w: 970, h: 250, name: "Wide banner" };
export const SIDE_SLOT: SlotSize = { w: 300, h: 250, name: "Side rectangle" };

export function slotSize(zoneKey: string): SlotSize {
  return zoneKey === "archive:sidebar" ? SIDE_SLOT : WIDE_SLOT;
}

/** "970 × 250" */
export const sizeLabel = (size: SlotSize) => `${size.w} × ${size.h}`;

/** Kept for older callers: the AdSize a slot's placeholder corresponds to. */
export function defaultSlotSize(zoneKey: string): AdSize {
  return zoneKey === "archive:sidebar" ? "rectangle" : "leaderboard";
}
