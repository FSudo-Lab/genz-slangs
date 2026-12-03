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
import type { Ad, AdSize, AppNotification, LeaderRow, NotificationType, PlacementMedia, Result, Slang, SubmitInput, User } from "./types";
import { slugify } from "./utils";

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
  notifications: AppNotification[];
  currentUserId: string | null;
  ads: Ad[];
  adPlacements: Record<string, string>; // zone key → ad id (draft)
  publishedPlacements: Record<string, string>; // zone key → ad id (live, what public pages see)
  placementMedia: Record<string, PlacementMedia>; // zone key → uploaded media
  placementLinks: Record<string, string>; // zone key → destination URL (draft)
  publishedLinks: Record<string, string>; // zone key → destination URL (live)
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
  adPlacements: Record<string, string>;
  publishedPlacements: Record<string, string>;
  placementMedia: Record<string, PlacementMedia>;
  placementLinks: Record<string, string>;
  publishedLinks: Record<string, string>;
  getUser: (id: string) => User | undefined;
  getBySlug: (slug: string) => Slang | undefined;
  getZoneAd: (zone: string, draft?: boolean) => Ad | null;
  getZoneMedia: (zone: string) => PlacementMedia | null;
  getZoneLink: (zone: string, draft?: boolean) => string | null;
  login: (email: string, password: string) => Result;
  signup: (username: string, email: string, password: string) => Result;
  logout: () => void;
  submit: (input: SubmitInput) => Result;
  resubmit: (id: string, input: SubmitInput) => Result;
  approve: (id: string) => void;
  reject: (id: string, reason: string) => void;
  recordView: (id: string) => void;
  resetDemo: () => void;
  dismissToast: (id: number) => void;
  pushToast: (message: string, tone?: "ok" | "error") => void;
  createAd: (name: string, size: AdSize) => void;
  updateAd: (id: string, updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH">>) => void;
  setPlacementMedia: (zone: string, mediaUrl: string, mediaType: "image" | "video") => void;
  clearPlacementMedia: (zone: string) => void;
  setPlacementLink: (zone: string, url: string) => void;
  toggleAd: (id: string) => void;
  deleteAd: (id: string) => void;
  placeAd: (zone: string, adId: string) => void;
  removeAdFromZone: (zone: string) => void;
  publishPlacements: () => void;
}

const StoreContext = createContext<Store | null>(null);

const initialState = (): PersistedState => ({
  users: SEED_USERS,
  slangs: SEED_SLANGS,
  notifications: [],
  currentUserId: null,
  ads: [],
  adPlacements: {},
  publishedPlacements: {},
  placementMedia: {},
  placementLinks: {},
  publishedLinks: {},
});

/** Build a notification for the author of a slang entry (GA-09). */
function makeNotification(slang: Slang, type: NotificationType, detail?: string): AppNotification {
  const copy: Record<NotificationType, { title: string; message: string }> = {
    submitted: { title: "Submission received", message: `"${slang.word}" is now waiting for admin review.` },
    approved: { title: "Approved!", message: `"${slang.word}" is now live in the archive.` },
    rejected: {
      title: "Needs changes",
      message: `"${slang.word}" wasn't approved${detail ? `: ${detail}` : "."}`,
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
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (Array.isArray(parsed.users) && Array.isArray(parsed.slangs)) {
          setState({
            ...parsed,
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            ads: Array.isArray(parsed.ads) ? parsed.ads : [],
            adPlacements: parsed.adPlacements && typeof parsed.adPlacements === "object" ? parsed.adPlacements : {},
            // Older saves have no published copy: treat what was placed as already live.
            publishedPlacements: parsed.publishedPlacements && typeof parsed.publishedPlacements === "object"
              ? parsed.publishedPlacements
              : (parsed.adPlacements && typeof parsed.adPlacements === "object" ? { ...parsed.adPlacements } : {}),
            placementMedia: parsed.placementMedia && typeof parsed.placementMedia === "object" ? parsed.placementMedia : {},
            placementLinks: parsed.placementLinks && typeof parsed.placementLinks === "object" ? parsed.placementLinks : {},
            publishedLinks: parsed.publishedLinks && typeof parsed.publishedLinks === "object" ? parsed.publishedLinks : {},
          });
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  }, [state, ready]);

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
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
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
      if (input.example.trim().length < 5) return { ok: false, error: "Add an example sentence." };
      const slug = slugify(word);
      if (!slug) return { ok: false, error: "Word must contain letters or numbers." };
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
    [state.slangs],
  );

  const submit = useCallback(
    (input: SubmitInput): Result => {
      if (!currentUser) return { ok: false, error: "Log in to submit a slang." };
      const check = validate(input);
      if (!check.ok) return check;
      const slang: Slang = {
        id: `s-${Date.now().toString(36)}`,
        slug: slugify(input.word),
        word: input.word.trim(),
        meaning: input.meaning.trim(),
        example: input.example.trim(),
        origin: input.origin.trim(),
        category: input.category,
        authorId: currentUser.id,
        status: "pending",
        views: 0,
        createdAt: new Date().toISOString(),
      };
      setState((s) => ({
        ...s,
        slangs: [slang, ...s.slangs],
        notifications: [makeNotification(slang, "submitted"), ...s.notifications],
      }));
      pushToast("Submitted! Waiting for admin review.");
      return { ok: true };
    },
    [currentUser, validate, pushToast],
  );

  const resubmit = useCallback(
    (id: string, input: SubmitInput): Result => {
      if (!currentUser) return { ok: false, error: "Log in first." };
      const target = state.slangs.find((s) => s.id === id);
      if (!target || target.authorId !== currentUser.id || target.status !== "rejected")
        return { ok: false, error: "Only your rejected submissions can be resubmitted." };
      const check = validate(input, id);
      if (!check.ok) return check;
      const resubmitted: Slang = { ...target, slug: slugify(input.word), word: input.word.trim(), status: "pending" };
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
    [currentUser, state.slangs, validate, pushToast],
  );

  const approve = useCallback(
    (id: string) => {
      if (currentUser?.role !== "admin") return;
      const target = state.slangs.find((x) => x.id === id);
      if (!target || target.status === "approved") return;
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
    },
    [currentUser, state.slangs, pushToast],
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

  const getZoneAd = useCallback(
    (zone: string, draft = false): Ad | null => {
      const adId = (draft ? state.adPlacements : state.publishedPlacements)[zone];
      if (!adId) return null;
      const ad = state.ads.find((a) => a.id === adId);
      return ad?.active ? ad : null;
    },
    [state.ads, state.adPlacements, state.publishedPlacements],
  );

  const getZoneMedia = useCallback(
    (zone: string): PlacementMedia | null => state.placementMedia[zone] ?? null,
    [state.placementMedia],
  );

  const setPlacementMedia = useCallback((zone: string, mediaUrl: string, mediaType: "image" | "video") => {
    setState((s) => ({ ...s, placementMedia: { ...s.placementMedia, [zone]: { mediaUrl, mediaType } } }));
  }, []);

  const getZoneLink = useCallback(
    (zone: string, draft = false): string | null => (draft ? state.placementLinks : state.publishedLinks)[zone] || null,
    [state.placementLinks, state.publishedLinks],
  );

  const setPlacementLink = useCallback((zone: string, url: string) => {
    setState((s) => {
      const links = { ...s.placementLinks };
      if (url.trim()) links[zone] = url.trim();
      else delete links[zone];
      return { ...s, placementLinks: links };
    });
  }, []);

  const clearPlacementMedia = useCallback((zone: string) => {
    setState((s) => {
      const pm = { ...s.placementMedia };
      delete pm[zone];
      return { ...s, placementMedia: pm };
    });
  }, []);

  const createAd = useCallback((name: string, size: AdSize) => {
    const ad: Ad = {
      id: `ad-${Date.now().toString(36)}`,
      name: name.trim(),
      size,
      active: true,
      createdAt: new Date().toISOString(),
    };
    setState((s) => ({ ...s, ads: [...s.ads, ad] }));
    pushToast(`Ad "${ad.name}" created.`);
  }, [pushToast]);

  const updateAd = useCallback((id: string, updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH">>) => {
    setState((s) => ({
      ...s,
      ads: s.ads.map((a) => a.id === id ? { ...a, ...updates } : a),
    }));
  }, []);

  const toggleAd = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      ads: s.ads.map((a) => a.id === id ? { ...a, active: !a.active } : a),
    }));
  }, []);

  const deleteAd = useCallback((id: string) => {
    setState((s) => {
      const placements = { ...s.adPlacements };
      const pm = { ...s.placementMedia };
      const links = { ...s.placementLinks };
      for (const zone of Object.keys(placements)) {
        if (placements[zone] === id) { delete placements[zone]; delete pm[zone]; delete links[zone]; }
      }
      const published = { ...s.publishedPlacements };
      for (const zone of Object.keys(published)) {
        if (published[zone] === id) delete published[zone];
      }
      return { ...s, ads: s.ads.filter((a) => a.id !== id), adPlacements: placements, publishedPlacements: published, placementMedia: pm, placementLinks: links };
    });
    pushToast("Ad deleted.");
  }, [pushToast]);

  // Ad Manager edits are drafts; public pages only change when the admin publishes.
  const publishPlacements = useCallback(() => {
    setState((s) => ({ ...s, publishedPlacements: { ...s.adPlacements }, publishedLinks: { ...s.placementLinks } }));
  }, []);

  const placeAd = useCallback((zone: string, adId: string) => {
    setState((s) => ({ ...s, adPlacements: { ...s.adPlacements, [zone]: adId } }));
  }, []);

  const removeAdFromZone = useCallback((zone: string) => {
    setState((s) => {
      const placements = { ...s.adPlacements };
      const pm = { ...s.placementMedia };
      const links = { ...s.placementLinks };
      delete placements[zone];
      delete pm[zone];
      delete links[zone];
      return { ...s, adPlacements: placements, placementMedia: pm, placementLinks: links };
    });
  }, []);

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
    adPlacements: state.adPlacements,
    publishedPlacements: state.publishedPlacements,
    placementMedia: state.placementMedia,
    placementLinks: state.placementLinks,
    publishedLinks: state.publishedLinks,
    getUser,
    getBySlug: getBySlugFinal,
    getZoneAd,
    getZoneMedia,
    getZoneLink,
    login,
    signup,
    logout,
    submit,
    resubmit,
    approve,
    reject,
    recordView,
    resetDemo,
    dismissToast,
    pushToast,
    createAd,
    updateAd,
    toggleAd,
    deleteAd,
    placeAd,
    removeAdFromZone,
    publishPlacements,
    setPlacementMedia,
    clearPlacementMedia,
    setPlacementLink,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
