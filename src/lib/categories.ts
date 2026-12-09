/**
 * Category name rules for the Word Library. Used by the store (the final check) and the
 * forms (live hints), so both always agree.
 */
export const CATEGORY_MIN = 2;
export const CATEGORY_MAX = 24;

export interface CategoryCheck {
  ok: boolean;
  /** The cleaned name to save (trimmed, single spaces). */
  name: string;
  /** Blocking problem: empty, too long, bad characters, reserved, or a duplicate. */
  error?: string;
  /** Not blocking on its own: an existing category this looks like (plural, one typo away). */
  similar?: string;
}

/** Collapse spaces and trim: "  K   pop " → "K pop". */
export const cleanCategoryName = (raw: string) => raw.replace(/\s+/g, " ").trim();

/** Compare names ignoring case, spaces and punctuation: "K-Pop", "kpop" and "K pop" are the same. */
const norm = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Possible singular forms, so "Vibe"/"Vibes" and "Match"/"Matches" are caught. */
const singulars = (n: string) => {
  const forms = new Set([n]);
  if (n.length > 3 && n.endsWith("s")) forms.add(n.slice(0, -1));
  if (n.length > 4 && n.endsWith("es")) forms.add(n.slice(0, -2));
  return forms;
};

/** Levenshtein distance, stopping early once it passes `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Check a category name against the existing list.
 * `ignore` is the category being renamed, so renaming "Gaming" to "gaming" is allowed.
 */
export function checkCategoryName(raw: string, existing: string[], ignore?: string): CategoryCheck {
  const name = cleanCategoryName(raw);
  if (!name) return { ok: false, name, error: "Enter a category name." };
  if (name.length < CATEGORY_MIN) return { ok: false, name, error: `Use at least ${CATEGORY_MIN} characters.` };
  if (name.length > CATEGORY_MAX) return { ok: false, name, error: `Keep it to ${CATEGORY_MAX} characters or fewer.` };
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &'’.\-/]*$/u.test(name))
    return { ok: false, name, error: "Start with a letter or number. Use only letters, numbers, spaces, & ' - . or /." };
  if (!/\p{L}/u.test(name)) return { ok: false, name, error: "Include at least one letter." };
  const n = norm(name);
  if (n === "all") return { ok: false, name, error: `"All" is reserved for the filter. Pick another name.` };

  const others = existing.filter((c) => c !== ignore);
  const exact = others.find((c) => c.toLowerCase() === name.toLowerCase());
  if (exact) return { ok: false, name, error: `"${exact}" already exists.` };
  const same = others.find((c) => norm(c) === n);
  if (same) return { ok: false, name, error: `Same as "${same}" (case, spaces and punctuation are ignored).` };

  const mine = singulars(n);
  const similar = others.find((c) => {
    const m = norm(c);
    if ([...singulars(m)].some((f) => mine.has(f))) return true; // Vibe / Vibes, Match / Matches
    // One letter off counts only for longer names, so short ones like Food and Mood can both exist.
    return Math.min(m.length, n.length) >= 5 && distance(m, n, 1) <= 1; // Gamming / Gaming
  });
  return similar ? { ok: true, name, similar } : { ok: true, name };
}
