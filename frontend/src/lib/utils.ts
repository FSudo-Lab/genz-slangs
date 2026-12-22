import type { PartOfSpeech, Slang, SubmitInput } from "./types";

/** GA-39: the Part of Speech dropdown, in the order the ticket lists them. */
export const PARTS_OF_SPEECH: { id: PartOfSpeech; label: string }[] = [
  { id: "noun", label: "Noun" },
  { id: "verb", label: "Verb" },
  { id: "adjective", label: "Adjective" },
  { id: "adverb", label: "Adverb" },
  { id: "interjection", label: "Interjection" },
  { id: "phrase", label: "Phrase" },
];
export const PRONUNCIATION_MAX = 60;

export const partOfSpeechLabel = (id?: PartOfSpeech | null) => PARTS_OF_SPEECH.find((p) => p.id === id)?.label ?? "";

/** The form values for editing an existing entry. */
export function toSubmitInput(s: Slang): SubmitInput {
  return {
    word: s.word,
    meaning: s.meaning,
    example: s.example,
    origin: s.origin,
    category: s.category,
    partOfSpeech: s.partOfSpeech ?? null,
    pronunciation: s.pronunciation ?? "",
    relatedIds: s.relatedIds ?? [],
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function firstLetter(word: string): string {
  const c = word.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

export function daysAgoISO(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

/**
 * Normalise an advertiser link for use as an href. Adds https:// when the scheme is missing
 * ("example.com" → "https://example.com") and returns null for anything that is not an
 * http(s) web address, so values like "javascript:..." can never become a clickable link.
 */
export function toSafeUrl(input: string | null | undefined): string | null {
  const raw = input?.trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.href;
  } catch {
    return null;
  }
}
