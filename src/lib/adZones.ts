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
  { key: "home:after-trending", page: "home",    label: "After Trending",       risk: "safe",    note: "Between trending words and the how-it-works steps. Good breathing room." },
  { key: "home:after-steps",    page: "home",    label: "After How It Works",   risk: "safe",    note: "Between the steps and top contributors. Low-disruption area." },
  { key: "home:above-cta",      page: "home",    label: "Before Submit CTA",    risk: "caution", note: "Right above the main CTA band. May reduce click-through on the submit button." },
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
    { type: "zone",    zoneKey: "home:after-trending" },
    { type: "section", label: "📋 How It Works (3 steps)",            height: 60 },
    { type: "zone",    zoneKey: "home:after-steps" },
    { type: "section", label: "🏆 Top Contributors",                  height: 60 },
    { type: "zone",    zoneKey: "home:above-cta" },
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

/** Every slot is always on the page. With no live ad it shows the "Put Your Ad Here" placeholder at this size. */
export function defaultSlotSize(zoneKey: string): AdSize {
  return zoneKey === "archive:sidebar" ? "rectangle" : "leaderboard";
}
