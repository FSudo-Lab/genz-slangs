"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SEED_SLANGS, SEED_USERS } from "./seed";
import { DEFAULT_CATEGORIES } from "./types";
import type { Category, Ad, AdSize, AppNotification, LeaderRow, NotificationType, Result, Slang, SubmitInput, User } from "./types";
import { slugify } from "./utils";
import { isAdLive } from "./adSchedule";
import { pruneAdMedia } from "./adMedia";
import { checkCategoryName as checkCategoryRules } from "./categories";

/**
 * Client-side mock "backend" for the MVP.
 * Everything lives in React state, persisted to localStorage so the demo survives refresh.
 * Swap this module for real API calls (FastAPI + Supabase) later — pages only use the hook below.
 */

const STORAGE_KEY = "gen-archives:v3";
const VIEWED_KEY = "gen-archives:viewed";

interface PersistedState {
  users: User[];
  slangs: Slang[];
  categories: Category[]; // managed by admins in the Word Library
  notifications: AppNotification[];
  currentUserId: string | null;
  ads: Ad[];
  publishedAds: Ad[]; // live copy of the ads (creative, link, schedule) public pages use
  adPlacements: Record<string, string[]>; // zone key → ad ids that rotate there (draft)
  publishedPlacements: Record<string, string[]>; // zone key → ad ids (live)
}

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error";
}

interface Store {
  ready: boolean;
  currentUser: User | null;
  users: User[];
  slangs: Slang[];
  approved: Slang[];
  pending: Slang[];
  mySubmissions: Slang[];
  topViewed: LeaderRow[];
  topSubmitters: LeaderRow[];
  leaders: LeaderRow[];
  /** Notifications for the logged-in user, newest first. */
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  toasts: Toast[];
  ads: Ad[];
  publishedAds: Ad[];
  adPlacements: Record<string, string[]>;
  publishedPlacements: Record<string, string[]>;
  getUser: (id: string) => User | undefined;
  getBySlug: (slug: string) => Slang | undefined;
  /** Ads that rotate in a zone. Live: published + active + inside its run dates. Draft: every active placed ad. */
  getZoneAds: (zone: string, draft?: boolean) => Ad[];
  login: (email: string, password: string) => Result;
  signup: (username: string, email: string, password: string) => Result;
  logout: () => void;
  submit: (input: SubmitInput) => Result;
  resubmit: (id: string, input: SubmitInput) => Result;
  approve: (id: string) => Result;
  reject: (id: string, reason: string) => void;
  recordView: (id: string) => void;
  resetDemo: () => void;
  /** Admin Word Library: categories and published entries. */
  categories: Category[];
  addCategory: (name: string, allowSimilar?: boolean) => Result;
  renameCategory: (from: string, to: string, allowSimilar?: boolean) => Result;
  removeCategory: (name: string, moveTo: string) => Result;
  updateSlang: (id: string, input: SubmitInput) => Result;
  deleteSlang: (id: string) => Result;
  dismissToast: (id: number) => void;
  pushToast: (message: string, tone?: "ok" | "error") => void;
  createAd: (name: string, size: AdSize) => string;
  updateAd: (
    id: string,
    updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH" | "creatives" | "startsAt" | "durationDays">>,
  ) => void;
  toggleAd: (id: string) => void;
  deleteAd: (id: string) => void;
  placeAd: (zone: string, adId: string) => void;
  removeAdFromZone: (zone: string, adId?: string) => void;
  publishPlacements: () => void;
}

const StoreContext = createContext<Store | null>(null);

const initialState = (): PersistedState => ({
  users: SEED_USERS,
  slangs: SEED_SLANGS,
  categories: [...DEFAULT_CATEGORIES],
  notifications: [],
  currentUserId: null,
  ads: [],
  publishedAds: [],
  adPlacements: {},
  publishedPlacements: {},
});

/** Trim, drop empties and case-insensitive duplicates, then add any category a word still uses. */
function loadCategories(raw: unknown, slangs: Slang[]): Category[] {
  const out: Category[] = [];
  const seen = new Set<string>();
  const push = (c: unknown) => {
    if (typeof c !== "string") return;
    const name = c.trim();
    if (!name || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    out.push(name);
  };
  (Array.isArray(raw) ? raw : DEFAULT_CATEGORIES).forEach(push);
  slangs.forEach((sl) => push(sl.category));
  return out.length ? out : [...DEFAULT_CATEGORIES];
}

type Json = Record<string, unknown>;

/** Parse and normalise saved app data; null when missing or not ours. */
function readSaved(raw: string | null): PersistedState | null {
  if (!raw) return null;
  const parsed = JSON.parse(raw) as PersistedState;
  if (!Array.isArray(parsed.users) || !Array.isArray(parsed.slangs)) return null;
  return {
    ...parsed,
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    categories: loadCategories(parsed.categories, parsed.slangs),
    ...migrateAds(parsed as unknown as Json),
  };
}
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Normalise saved ad data, including older saves (one ad per zone, media/links keyed by zone). */
function migrateAds(parsed: Json): Pick<PersistedState, "ads" | "publishedAds" | "adPlacements" | "publishedPlacements"> {
  const toLists = (v: unknown): Record<string, string[]> => {
    const out: Record<string, string[]> = {};
    if (!isObj(v)) return out;
    for (const [zone, val] of Object.entries(v)) {
      if (Array.isArray(val)) out[zone] = val.filter((x): x is string => typeof x === "string");
      else if (typeof val === "string" && val) out[zone] = [val];
    }
    return out;
  };
  const ads: Ad[] = Array.isArray(parsed.ads) ? (parsed.ads as Ad[]).map((a) => ({ ...a })) : [];
  const placements = toLists(parsed.adPlacements);
  const hadPublished = isObj(parsed.publishedPlacements);
  const published = hadPublished ? toLists(parsed.publishedPlacements) : { ...placements };

  // Legacy: creative and link used to be stored per zone. Move them onto the ad.
  const legacyMedia = isObj(parsed.placementMedia) ? (parsed.placementMedia as Record<string, { mediaUrl?: string; mediaType?: "image" | "video" }>) : {};
  const legacyLinks = isObj(parsed.placementLinks) ? (parsed.placementLinks as Record<string, string>) : {};
  const legacyLive = isObj(parsed.publishedLinks) ? (parsed.publishedLinks as Record<string, string>) : legacyLinks;
  let publishedAds: Ad[];
  if (Array.isArray(parsed.publishedAds)) {
    publishedAds = (parsed.publishedAds as Ad[]).map((a) => ({ ...a }));
  } else {
    publishedAds = ads.map((a) => ({ ...a }));
  }
  const apply = (list: Ad[], zones: Record<string, string[]>, links: Record<string, string>) => {
    for (const [zone, ids] of Object.entries(zones)) {
      for (const id of ids) {
        const ad = list.find((a) => a.id === id);
        if (!ad) continue;
        const m = legacyMedia[zone];
        if (!ad.media && m?.mediaUrl) ad.media = { type: m.mediaType ?? "image", url: m.mediaUrl };
        if (!ad.linkUrl && links[zone]) ad.linkUrl = links[zone];
      }
    }
  };
  if (Object.keys(legacyMedia).length || Object.keys(legacyLinks).length) {
    apply(ads, placements, legacyLinks);
    if (!Array.isArray(parsed.publishedAds)) apply(publishedAds, published, legacyLive);
  }
  // One ad now holds several creatives; fold the old single media/link into the first one.
  const toCreatives = (list: Ad[]) => {
    for (const a of list) {
      if (!Array.isArray(a.creatives)) {
        a.creatives = a.media || a.linkUrl ? [{ id: `c-${a.id}`, media: a.media, linkUrl: a.linkUrl }] : [];
      }
      delete a.media;
      delete a.linkUrl;
    }
  };
  toCreatives(ads);
  toCreatives(publishedAds);
  return { ads, publishedAds, adPlacements: placements, publishedPlacements: published };
}

/** Build a notification for the author of a slang entry (GA-09). */
function makeNotification(slang: Slang, type: NotificationType, detail?: string): AppNotification {
  const copy: Record<NotificationType, { title: string; message: string }> = {
    submitted: { title: "Submission received", message: `"${slang.word}" is now waiting for admin review.` },
    approved: { title: "Approved!", message: `"${slang.word}" is now live in the archive.` },
    rejected: {
      title: "Rejected",
      message: `"${slang.word}" was rejected${detail ? `: ${detail}` : "."}`,
    },
  };
  return {
    id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    userId: slang.authorId,
    slangId: slang.id,
    slug: slang.slug,
    type,
    ...copy[type],
    createdAt: new Date().toISOString(),
    read: false,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(initialState);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // Load persisted state after hydration (avoids SSR mismatch).
  useEffect(() => {
    try {
      const saved = readSaved(localStorage.getItem(STORAGE_KEY));
      if (saved) setState(saved);
    } catch {
      /* ignore corrupt storage */
    }
    setReady(true);
  }, []);

  // Another tab saved (e.g. a word page counted a view): take its data, so this tab shows the same
  // numbers and never writes its older copy back over the newer one.
  const fromOtherTab = useRef(false);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const saved = readSaved(e.newValue);
        if (!saved) return;
        fromOtherTab.current = true;
        setState(saved);
      } catch {
        /* ignore corrupt storage */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (fromOtherTab.current) {
      fromOtherTab.current = false; // already saved by the other tab
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  }, [state, ready]);

  // Drop cached ad files that no ad (draft or live) points to any more.
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      const keep = new Set<string>();
      for (const a of [...state.ads, ...state.publishedAds]) for (const c of a.creatives ?? []) if (c.media?.key) keep.add(c.media.key);
      void pruneAdMedia(keep);
    }, 2000);
    return () => window.clearTimeout(t);
  }, [state.ads, state.publishedAds, ready]);

  const pushToast = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId],
  );

  const getUser = useCallback((id: string) => state.users.find((u) => u.id === id), [state.users]);

  const approved = useMemo(() => state.slangs.filter((s) => s.status === "approved"), [state.slangs]);
  const pending = useMemo(
    () =>
      state.slangs
        .filter((s) => s.status === "pending")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), // newest submission first
    [state.slangs],
  );
  const mySubmissions = useMemo(
    () =>
      currentUser
        ? state.slangs
            .filter((s) => s.authorId === currentUser.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [state.slangs, currentUser],
  );

  const notifications = useMemo(
    () =>
      currentUser
        ? state.notifications.filter((n) => n.userId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [state.notifications, currentUser],
  );
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const markNotificationRead = useCallback((id: string) => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.userId === s.currentUserId ? { ...n, read: true } : n)),
    }));
  }, []);

  // Leaderboards only count approved slang.
  const leaderRows = useMemo<LeaderRow[]>(() => {
    const map = new Map<string, LeaderRow>();
    for (const s of approved) {
      const user = state.users.find((u) => u.id === s.authorId);
      if (!user || user.role === "admin") continue;
      const row = map.get(user.id) ?? { user, totalViews: 0, approvedCount: 0 };
      row.totalViews += s.views;
      row.approvedCount += 1;
      map.set(user.id, row);
    }
    return [...map.values()];
  }, [approved, state.users]);

  const topViewed = useMemo(
    () => [...leaderRows].sort((a, b) => b.totalViews - a.totalViews || b.approvedCount - a.approvedCount).slice(0, 10),
    [leaderRows],
  );
  const topSubmitters = useMemo(
    () => [...leaderRows].sort((a, b) => b.approvedCount - a.approvedCount || b.totalViews - a.totalViews).slice(0, 10),
    [leaderRows],
  );

  const login = useCallback(
    (email: string, password: string): Result => {
      const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user || user.password !== password) return { ok: false, error: "Incorrect email or password." };
      setState((s) => ({ ...s, currentUserId: user.id }));
      const unread = state.notifications.filter((n) => n.userId === user.id && !n.read).length;
      pushToast(
        unread > 0
          ? `Welcome back, ${user.username}! You have ${unread} new notification${unread === 1 ? "" : "s"}.`
          : `Welcome back, ${user.username}!`,
      );
      return { ok: true };
    },
    [state.users, state.notifications, pushToast],
  );

  const signup = useCallback(
    (username: string, email: string, password: string): Result => {
      const name = username.trim();
      const mail = email.trim().toLowerCase();
      if (name.length < 3) return { ok: false, error: "Username must be at least 3 characters." };
      if (!/^\S+@\S+\.\S+$/.test(mail)) return { ok: false, error: "Enter a valid email." };
      if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
      if (state.users.some((u) => u.email.toLowerCase() === mail)) return { ok: false, error: "Email is already registered." };
      if (state.users.some((u) => u.username.toLowerCase() === name.toLowerCase()))
        return { ok: false, error: "Username is taken." };
      const user: User = {
        id: `u-${Date.now().toString(36)}`,
        username: name,
        email: mail,
        password,
        role: "user",
        joinedAt: new Date().toISOString(),
      };
      setState((s) => ({ ...s, users: [...s.users, user], currentUserId: user.id }));
      pushToast(`Account created. Welcome, ${name}!`);
      return { ok: true };
    },
    [state.users, pushToast],
  );

  const logout = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: null }));
    pushToast("Logged out.");
  }, [pushToast]);

  const validate = useCallback(
    (input: SubmitInput, ignoreId?: string): Result => {
      const word = input.word.trim();
      if (word.length < 2) return { ok: false, error: "Word is too short." };
      if (word.length > 40) return { ok: false, error: "Word is too long (max 40)." };
      if (input.meaning.trim().length < 10) return { ok: false, error: "Meaning needs at least 10 characters." };
      if (input.meaning.trim().length > 280) return { ok: false, error: "Meaning is too long (max 280)." };
      if (input.example.trim().length < 5) return { ok: false, error: "Add an example sentence." };
      if (input.example.trim().length > 160) return { ok: false, error: "Example is too long (max 160)." };
      if (input.origin.trim().length > 160) return { ok: false, error: "Origin is too long (max 160)." };
      const slug = slugify(word);
      if (!slug) return { ok: false, error: "Word must contain letters or numbers." };
      if (!state.categories.includes(input.category)) return { ok: false, error: "Pick a category from the list." };
      const dup = state.slangs.find(
        (s) => s.slug === slug && s.id !== ignoreId && (s.status === "approved" || s.status === "pending"),
      );
      if (dup)
        return {
          ok: false,
          error: dup.status === "approved" ? "That word is already in the archive." : "That word is already awaiting review.",
        };
      return { ok: true };
    },
    [state.slangs, state.categories],
  );

  const cleanRelatedIds = useCallback(
    (ids: string[] | undefined, ignoreId?: string): string[] | undefined => {
      if (!ids?.length) return undefined;
      const approvedIds = new Set(state.slangs.filter((s) => s.status === "approved").map((s) => s.id));
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const rid of ids) {
        if (rid === ignoreId || seen.has(rid) || !approvedIds.has(rid)) continue;
        seen.add(rid);
        cleaned.push(rid);
        if (cleaned.length >= 5) break;
      }
      return cleaned.length ? cleaned : undefined;
    },
    [state.slangs],
  );

  const submit = useCallback(
    (input: SubmitInput): Result => {
      if (!currentUser) return { ok: false, error: "Log in to submit a slang." };
      const check = validate(input);
      if (!check.ok) return check;
      const isAdmin = currentUser.role === "admin";
      const slang: Slang = {
        id: `s-${Date.now().toString(36)}`,
        slug: slugify(input.word),
        word: input.word.trim(),
        meaning: input.meaning.trim(),
        example: input.example.trim(),
        origin: input.origin.trim(),
        category: input.category,
        relatedIds: cleanRelatedIds(input.relatedIds),
        authorId: currentUser.id,
        status: isAdmin ? "approved" : "pending",
        views: 0,
        createdAt: new Date().toISOString(),
      };
      setState((s) => ({
        ...s,
        slangs: [slang, ...s.slangs],
        notifications: isAdmin ? s.notifications : [makeNotification(slang, "submitted"), ...s.notifications],
      }));
      pushToast(isAdmin ? "Published! It's now live in the archive." : "Submitted! Waiting for admin review.");
      return { ok: true };
    },
    [currentUser, validate, cleanRelatedIds, pushToast],
  );

  const resubmit = useCallback(
    (id: string, input: SubmitInput): Result => {
      if (!currentUser) return { ok: false, error: "Log in first." };
      const target = state.slangs.find((s) => s.id === id);
      if (!target || target.authorId !== currentUser.id || target.status !== "rejected")
        return { ok: false, error: "Only your rejected submissions can be resubmitted." };
      const check = validate(input, id);
      if (!check.ok) return check;
      const relatedIds = cleanRelatedIds(input.relatedIds, id);
      const resubmitted: Slang = { ...target, slug: slugify(input.word), word: input.word.trim(), relatedIds, status: "pending" };
      setState((s) => ({
        ...s,
        notifications: [makeNotification(resubmitted, "submitted"), ...s.notifications],
        slangs: s.slangs.map((x) =>
          x.id === id
            ? {
                ...x,
                slug: slugify(input.word),
                word: input.word.trim(),
                meaning: input.meaning.trim(),
                example: input.example.trim(),
                origin: input.origin.trim(),
                category: input.category,
                relatedIds,
                status: "pending" as const,
                createdAt: new Date().toISOString(),
                reviewedAt: undefined,
                reviewedBy: undefined,
                rejectionReason: undefined,
              }
            : x,
        ),
      }));
      pushToast("Resubmitted for review.");
      return { ok: true };
    },
    [currentUser, state.slangs, validate, cleanRelatedIds, pushToast],
  );

  const approve = useCallback(
    (id: string): Result => {
      if (currentUser?.role !== "admin") return { ok: false, error: "Only admins can approve words." };
      const target = state.slangs.find((x) => x.id === id);
      if (!target) return { ok: false, error: "That word no longer exists." };
      if (target.status === "approved") return { ok: false, error: "That word is already approved." };
      // Same content rules as submitting, plus a check that it won't clash with a word already live.
      const check = validate(
        { word: target.word, meaning: target.meaning, example: target.example, origin: target.origin, category: target.category },
        id,
      );
      if (!check.ok) return check;
      if (!state.categories.includes(target.category)) return { ok: false, error: "Pick a valid category before approving." };
      if (state.slangs.some((x) => x.id !== id && x.status === "approved" && x.slug === slugify(target.word)))
        return { ok: false, error: "A word with the same spelling is already live in the archive." };
      setState((s) => ({
        ...s,
        notifications: [makeNotification(target, "approved"), ...s.notifications],
        slangs: s.slangs.map((x) =>
          x.id === id
            ? { ...x, status: "approved" as const, reviewedAt: new Date().toISOString(), reviewedBy: currentUser.id, rejectionReason: undefined }
            : x,
        ),
      }));
      pushToast("Approved. It's now live in the archive.");
      return { ok: true };
    },
    [currentUser, state.slangs, state.categories, validate, pushToast],
  );

  const reject = useCallback(
    (id: string, reason: string) => {
      if (currentUser?.role !== "admin") return;
      const target = state.slangs.find((x) => x.id === id);
      if (!target || target.status === "rejected") return;
      setState((s) => ({
        ...s,
        notifications: [makeNotification(target, "rejected", reason.trim()), ...s.notifications],
        slangs: s.slangs.map((x) =>
          x.id === id
            ? { ...x, status: "rejected" as const, reviewedAt: new Date().toISOString(), reviewedBy: currentUser.id, rejectionReason: reason.trim() }
            : x,
        ),
      }));
      pushToast("Rejected. The user will see the reason.", "ok");
    },
    [currentUser, state.slangs, pushToast],
  );

  // Count a view once per browser session per word.
  const recordView = useCallback((id: string) => {
    try {
      const seen: string[] = JSON.parse(sessionStorage.getItem(VIEWED_KEY) ?? "[]");
      if (seen.includes(id)) return;
      sessionStorage.setItem(VIEWED_KEY, JSON.stringify([...seen, id]));
    } catch {
      /* ignore */
    }
    setState((s) => ({
      ...s,
      slangs: s.slangs.map((x) => (x.id === id && x.status === "approved" ? { ...x, views: x.views + 1 } : x)),
    }));
  }, []);

  const resetDemo = useCallback(() => {
    try {
      sessionStorage.removeItem(VIEWED_KEY);
    } catch {
      /* ignore */
    }
    setState(initialState());
    pushToast("Demo data reset.");
  }, [pushToast]);

  const getBySlugFinal = useCallback(
    (slug: string) => state.slangs.find((s) => s.slug === slug && s.status === "approved"),
    [state.slangs],
  );

  const getZoneAds = useCallback(
    (zone: string, draft = false): Ad[] => {
      const ids = (draft ? state.adPlacements : state.publishedPlacements)[zone] ?? [];
      const pool = draft ? state.ads : state.publishedAds;
      const now = Date.now();
      const out: Ad[] = [];
      for (const id of ids) {
        const ad = pool.find((a) => a.id === id);
        if (!ad) continue;
        if (draft ? ad.active : isAdLive(ad, now)) out.push(ad);
      }
      return out;
    },
    [state.ads, state.publishedAds, state.adPlacements, state.publishedPlacements],
  );

  const createAd = useCallback((name: string, size: AdSize): string => {
    const ad: Ad = {
      id: `ad-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      size,
      active: true,
      createdAt: new Date().toISOString(),
      creatives: [],
    };
    setState((s) => ({ ...s, ads: [...s.ads, ad] }));
    pushToast(`Ad "${ad.name}" created.`);
    return ad.id;
  }, [pushToast]);

  const updateAd = useCallback(
    (
      id: string,
      updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH" | "creatives" | "startsAt" | "durationDays">>,
    ) => {
      setState((s) => ({
        ...s,
        ads: s.ads.map((a) => {
          if (a.id !== id) return a;
          const next: Ad = { ...a, ...updates };
          // Clearing a field sends undefined: drop the key so it doesn't linger.
          for (const k of Object.keys(updates) as (keyof typeof updates)[]) {
            if (updates[k] === undefined) delete (next as unknown as Json)[k];
          }
          return next;
        }),
      }));
    },
    [],
  );

  const toggleAd = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      ads: s.ads.map((a) => a.id === id ? { ...a, active: !a.active } : a),
    }));
  }, []);

  const deleteAd = useCallback((id: string) => {
    setState((s) => {
      const strip = (p: Record<string, string[]>) => {
        const out: Record<string, string[]> = {};
        for (const [zone, ids] of Object.entries(p)) {
          const rest = ids.filter((x) => x !== id);
          if (rest.length) out[zone] = rest;
        }
        return out;
      };
      // Live copy stays until the next publish, so deleting a draft never changes the public site early.
      return { ...s, ads: s.ads.filter((a) => a.id !== id), adPlacements: strip(s.adPlacements) };
    });
    pushToast("Ad deleted.");
  }, [pushToast]);

  // Ad Manager edits are drafts; public pages only change when the admin publishes.
  const publishPlacements = useCallback(() => {
    setState((s) => ({
      ...s,
      publishedAds: s.ads.map((a) => ({ ...a })),
      publishedPlacements: Object.fromEntries(Object.entries(s.adPlacements).map(([z, ids]) => [z, [...ids]])),
    }));
  }, []);

  const placeAd = useCallback((zone: string, adId: string) => {
    setState((s) => {
      const cur = s.adPlacements[zone] ?? [];
      if (cur.includes(adId)) return s;
      return { ...s, adPlacements: { ...s.adPlacements, [zone]: [...cur, adId] } };
    });
  }, []);

  const removeAdFromZone = useCallback((zone: string, adId?: string) => {
    setState((s) => {
      const placements = { ...s.adPlacements };
      const rest = adId ? (placements[zone] ?? []).filter((x) => x !== adId) : [];
      if (rest.length) placements[zone] = rest;
      else delete placements[zone];
      return { ...s, adPlacements: placements };
    });
  }, []);

  // ---------- Word Library (admin) ----------
  const isAdmin = currentUser?.role === "admin";

  /**
   * Category rules live in lib/categories.ts (shared with the form hints).
   * A name that only looks like an existing one (plural, one typo) needs allowSimilar to go through.
   */
  const checkCategoryName = useCallback(
    (raw: string, ignore: string | undefined, allowSimilar: boolean): Result & { name: string } => {
      const check = checkCategoryRules(raw, state.categories, ignore);
      if (!check.ok) return { ok: false, error: check.error, name: check.name };
      if (check.similar && !allowSimilar)
        return { ok: false, error: `Looks a lot like "${check.similar}". Check it isn't the same category.`, similar: check.similar, name: check.name };
      return { ok: true, name: check.name };
    },
    [state.categories],
  );

  const addCategory = useCallback(
    (raw: string, allowSimilar = false): Result => {
      if (!isAdmin) return { ok: false, error: "Only admins can manage categories." };
      const check = checkCategoryName(raw, undefined, allowSimilar);
      if (!check.ok) return check;
      const name = check.name;
      setState((s) => ({ ...s, categories: [...s.categories, name] }));
      pushToast(`Category "${name}" added.`);
      return { ok: true };
    },
    [isAdmin, checkCategoryName, pushToast],
  );

  const renameCategory = useCallback(
    (from: string, raw: string, allowSimilar = false): Result => {
      if (!isAdmin) return { ok: false, error: "Only admins can manage categories." };
      if (!state.categories.includes(from)) return { ok: false, error: "That category no longer exists." };
      const check = checkCategoryName(raw, from, allowSimilar);
      if (!check.ok) return check;
      const to = check.name;
      if (to === from) return { ok: true };
      // Every word in the old category moves with it, so nothing is lost.
      setState((s) => ({
        ...s,
        categories: s.categories.map((c) => (c === from ? to : c)),
        slangs: s.slangs.map((x) => (x.category === from ? { ...x, category: to } : x)),
      }));
      pushToast(`Renamed "${from}" to "${to}".`);
      return { ok: true };
    },
    [isAdmin, state.categories, checkCategoryName, pushToast],
  );

  const removeCategory = useCallback(
    (name: string, moveTo: string): Result => {
      if (!isAdmin) return { ok: false, error: "Only admins can manage categories." };
      if (!state.categories.includes(name)) return { ok: false, error: "That category no longer exists." };
      if (state.categories.length <= 1) return { ok: false, error: "Keep at least one category." };
      if (moveTo === name || !state.categories.includes(moveTo)) return { ok: false, error: "Pick another category for its words." };
      const moved = state.slangs.filter((x) => x.category === name).length;
      setState((s) => ({
        ...s,
        categories: s.categories.filter((c) => c !== name),
        slangs: s.slangs.map((x) => (x.category === name ? { ...x, category: moveTo } : x)),
      }));
      pushToast(moved ? `Removed "${name}". ${moved} word${moved === 1 ? "" : "s"} moved to "${moveTo}".` : `Removed "${name}".`);
      return { ok: true };
    },
    [isAdmin, state.categories, state.slangs, pushToast],
  );

  const updateSlang = useCallback(
    (id: string, input: SubmitInput): Result => {
      if (!isAdmin) return { ok: false, error: "Only admins can edit words." };
      const target = state.slangs.find((x) => x.id === id);
      if (!target) return { ok: false, error: "That word no longer exists." };
      const check = validate(input, id);
      if (!check.ok) return check;
      const slug = slugify(input.word);
      const relatedIds = cleanRelatedIds(input.relatedIds, id);
      setState((s) => ({
        ...s,
        slangs: s.slangs.map((x) =>
          x.id === id
            ? {
                ...x,
                slug,
                word: input.word.trim(),
                meaning: input.meaning.trim(),
                example: input.example.trim(),
                origin: input.origin.trim(),
                category: input.category,
                relatedIds,
              }
            : x,
        ),
        // Keep notification links pointing at the word if its spelling changed.
        notifications: s.notifications.map((n) => (n.slangId === id ? { ...n, slug } : n)),
      }));
      pushToast(`Saved changes to "${input.word.trim()}".`);
      return { ok: true };
    },
    [isAdmin, state.slangs, validate, cleanRelatedIds, pushToast],
  );

  const deleteSlang = useCallback(
    (id: string): Result => {
      if (!isAdmin) return { ok: false, error: "Only admins can delete words." };
      const target = state.slangs.find((x) => x.id === id);
      if (!target) return { ok: false, error: "That word no longer exists." };
      setState((s) => ({
        ...s,
        slangs: s.slangs
          .filter((x) => x.id !== id)
          .map((x) => {
            if (!x.relatedIds?.includes(id)) return x;
            const rest = x.relatedIds.filter((r) => r !== id);
            return { ...x, relatedIds: rest.length ? rest : undefined };
          }),
        notifications: s.notifications.filter((n) => n.slangId !== id),
      }));
      pushToast(`Deleted "${target.word}".`);
      return { ok: true };
    },
    [isAdmin, state.slangs, pushToast],
  );

  const value: Store = {
    ready,
    currentUser,
    users: state.users,
    slangs: state.slangs,
    approved,
    pending,
    mySubmissions,
    topViewed,
    topSubmitters,
    leaders: leaderRows,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    ads: state.ads,
    publishedAds: state.publishedAds,
    adPlacements: state.adPlacements,
    publishedPlacements: state.publishedPlacements,
    getUser,
    getBySlug: getBySlugFinal,
    getZoneAds,
    login,
    signup,
    logout,
    submit,
    resubmit,
    approve,
    reject,
    recordView,
    resetDemo,
    categories: state.categories,
    addCategory,
    renameCategory,
    removeCategory,
    updateSlang,
    deleteSlang,
    dismissToast,
    pushToast,
    createAd,
    updateAd,
    toggleAd,
    deleteAd,
    placeAd,
    removeAdFromZone,
    publishPlacements,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
