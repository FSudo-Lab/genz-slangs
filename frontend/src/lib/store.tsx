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
import { AD_ZONES } from "./adZones";
import { isAdLive } from "./adSchedule";
import { pruneAdMedia } from "./adMedia";
import { api, ApiError, getToken, setToken } from "./api";
import { checkCategoryName as checkCategoryRules } from "./categories";
import { DEFAULT_CATEGORIES } from "./types";
import type {
  Ad,
  AdMedia,
  AdSize,
  AppNotification,
  LeaderRow,
  BeeCharacter,
  BeeDifficulty,
  BeeLeaderboard,
  BeeMove,
  BeeRoom,
  QuizAnswer,
  QuizLeaderboard,
  QuizRound,
  QuizRoundSummary,
  Result,
  Slang,
  SubmitInput,
  User,
} from "./types";

/** Message the Ads page sends to its live preview iframe with the current draft ads and slots. */
export const AD_DRAFT_MESSAGE = "gen-archives:ad-draft";

/**
 * Pages talk only to useStore(). The data itself is read from and saved to the API.
 * The browser keeps the login token, a random browser id for guest view counting,
 * and which words it already asked the API to count this session.
 */

const VIEWED_KEY = "gen-archives:viewed";
const VISITOR_KEY = "gen-archives:visitor";

/** A random id for this browser, so the API can tell guests apart when counting views (GA-33). */
function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}
const LEGACY_STORAGE_KEY = "gen-archives:v3";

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
  getZoneAds: (zone: string, draft?: boolean) => Ad[];
  login: (email: string, password: string) => Promise<Result>;
  signup: (username: string, email: string, password: string) => Promise<Result>;
  getGoogleAuthConfig: (redirectTo: string) => Promise<{ mode: "supabase" | "local"; authorizeUrl?: string | null }>;
  loginWithGoogle: (email: string, name?: string) => Promise<Result & { isNewUser?: boolean }>;
  completeGoogleSupabase: (accessToken: string) => Promise<Result & { isNewUser?: boolean }>;
  logout: () => void;
  /** GA-28: email a reset link (the reply never says whether the email has an account). */
  forgotPassword: (email: string) => Promise<Result>;
  /** GA-28: set a new password with the token from a reset link. */
  resetPassword: (token: string, password: string) => Promise<Result>;
  /** GA-28: change the signed-in user's password. They stay signed in. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<Result>;
  submit: (input: SubmitInput) => Promise<Result>;
  resubmit: (id: string, input: SubmitInput) => Promise<Result>;
  approve: (id: string) => Promise<Result>;
  reject: (id: string, reason: string) => Promise<Result>;
  recordView: (id: string) => void;
  /** GA-38: start a quiz round. The API keeps the answers until each question is answered. */
  startQuiz: () => Promise<QuizRound>;
  /** GA-38: answer the next question of a round. */
  answerQuiz: (roundId: string, index: number, choice: number) => Promise<QuizAnswer>;
  /** GA-38: the signed-in player's last rounds, newest first. */
  loadQuizHistory: () => Promise<QuizRoundSummary[]>;
  /** GA-38: one of the player's rounds (to review it, or continue an unfinished one). */
  getQuizRound: (roundId: string) => Promise<QuizRound>;
  /** GA-38: Top 10 quiz players (admins excluded) and the signed-in player's rank. */
  loadQuizLeaderboard: () => Promise<QuizLeaderboard>;
  /** GA-38 Spelling Bee: open a room. The creator hosts it. */
  createBeeRoom: (input: { character: BeeCharacter; rounds: 3 | 5; difficulty: BeeDifficulty }) => Promise<BeeRoom>;
  /** GA-38 Spelling Bee: the room as it is now (polled during a game). */
  getBeeRoom: (code: string) => Promise<BeeRoom>;
  /** GA-38 Spelling Bee: join, pick a character, change settings, start, hint, answer, leave, play again. */
  beeMove: (code: string, move: BeeMove, body?: object) => Promise<BeeRoom>;
  /** GA-38 Spelling Bee: the word and a sentence to read aloud, only for the player on their own turn. */
  getBeeSay: (code: string, turn: number) => Promise<{ word: string; sentence: string }>;
  /** GA-38 Spelling Bee: Top 10 by points (admins excluded) and the signed-in player's rank. */
  loadBeeLeaderboard: () => Promise<BeeLeaderboard>;
  resetDemo: () => void;
  categories: string[];
  addCategory: (name: string, allowSimilar?: boolean) => Promise<Result>;
  renameCategory: (from: string, to: string, allowSimilar?: boolean) => Promise<Result>;
  removeCategory: (name: string, moveTo: string) => Promise<Result>;
  updateSlang: (id: string, input: SubmitInput) => Promise<Result>;
  deleteSlang: (id: string) => Promise<Result>;
  dismissToast: (id: number) => void;
  pushToast: (message: string, tone?: "ok" | "error") => void;
  createAd: (name: string, size: AdSize) => Promise<string>;
  updateAd: (
    id: string,
    updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH" | "creatives" | "startsAt" | "durationDays">>,
  ) => void;
  toggleAd: (id: string) => void;
  deleteAd: (id: string) => void;
  /** Upload an ad image, GIF or video to the server and get back media every visitor can load. */
  uploadAdMedia: (file: File) => Promise<AdMedia>;
  placeAd: (zone: string, adId: string) => void;
  removeAdFromZone: (zone: string, adId?: string) => void;
  publishPlacements: () => Promise<boolean>;
}

interface Snapshot {
  users: User[];
  slangs: Slang[];
  categories: string[];
  notifications: AppNotification[];
  currentUser: User | null;
  ads: Ad[];
  publishedAds: Ad[];
  adPlacements: Record<string, string[]>;
  publishedPlacements: Record<string, string[]>;
}

interface AdsState {
  ads: Ad[];
  publishedAds: Ad[];
  adPlacements: Record<string, string[]>;
  publishedPlacements: Record<string, string[]>;
}

const emptyAds = (): Pick<Snapshot, "ads" | "publishedAds" | "adPlacements" | "publishedPlacements"> => ({
  ads: [],
  publishedAds: [],
  adPlacements: {},
  publishedPlacements: {},
});

const StoreContext = createContext<Store | null>(null);

function asUser(raw: Omit<User, "password">): User {
  return { ...raw, password: "" };
}

function asSlang(raw: Slang): Slang {
  return {
    ...raw,
    origin: raw.origin ?? "",
    partOfSpeech: raw.partOfSpeech ?? null,
    pronunciation: raw.pronunciation ?? "",
    relatedIds: raw.relatedIds?.length ? raw.relatedIds : undefined };
}

function mergeSlangs(base: Slang[], extra: Slang[]): Slang[] {
  const map = new Map(base.map((slang) => [slang.id, slang]));
  for (const slang of extra) map.set(slang.id, slang);
  return [...map.values()];
}

function problem(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Snapshot>({
    users: [],
    slangs: [],
    categories: [...DEFAULT_CATEGORIES],
    notifications: [],
    currentUser: null,
    ...emptyAds(),
  });
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const adPatches = useRef(new Map<string, Record<string, unknown>>());
  const adTimer = useRef(0);

  const pushToast = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((items) => [...items, { id, message, tone }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3800);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((items) => items.filter((item) => item.id !== id)), []);

  const loadAds = useCallback(async (isAdmin: boolean): Promise<Pick<Snapshot, "ads" | "publishedAds" | "adPlacements" | "publishedPlacements">> => {
    if (isAdmin) {
      const full = await api<AdsState>("/api/ads");
      return {
        ads: full.ads ?? [],
        publishedAds: full.publishedAds ?? [],
        adPlacements: full.adPlacements ?? {},
        publishedPlacements: full.publishedPlacements ?? {},
      };
    }
    const zones = await Promise.all(
      AD_ZONES.map(async (zone) => ({
        key: zone.key,
        ads: await api<Ad[]>(`/api/ads/zones/${encodeURIComponent(zone.key)}`),
      })),
    );
    const publishedAds: Ad[] = [];
    const publishedPlacements: Record<string, string[]> = {};
    const seen = new Set<string>();
    for (const zone of zones) {
      if (!zone.ads.length) continue;
      publishedPlacements[zone.key] = zone.ads.map((ad) => ad.id);
      for (const ad of zone.ads) {
        if (seen.has(ad.id)) continue;
        seen.add(ad.id);
        publishedAds.push(ad);
      }
    }
    return { ads: [], publishedAds, adPlacements: {}, publishedPlacements };
  }, []);

  // Ads page preview: the editor posts its current draft into this (iframe) page, so slots update in place.
  const previewDraft = useRef<Pick<Snapshot, "ads" | "adPlacements"> | null>(null);
  useEffect(() => {
    if (window.self === window.top) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as { type?: string; ads?: Ad[]; adPlacements?: Record<string, string[]> } | null;
      if (data?.type !== AD_DRAFT_MESSAGE || !Array.isArray(data.ads) || !data.adPlacements) return;
      const draft = { ads: data.ads, adPlacements: data.adPlacements };
      previewDraft.current = draft;
      setState((current) => ({ ...current, ...draft }));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const refresh = useCallback(async (): Promise<{ username: string | null; unread: number }> => {
    // Requests that don't depend on each other run in parallel, so a full load takes two round trips instead of five.
    const meRequest: Promise<User | null> = getToken()
      ? api<Omit<User, "password">>("/api/auth/me")
          .then(asUser)
          .catch((error: unknown) => {
            // Forget the token only when the API rejects it, not when the request was cut off (reload, lost connection).
            if (error instanceof ApiError) setToken(null);
            return null;
          })
      : Promise.resolve(null);
    const [usersRaw, categories, approvedRaw, currentUser] = await Promise.all([
      api<Omit<User, "password">[]>("/api/users"),
      api<string[]>("/api/categories"),
      api<Slang[]>("/api/slangs"),
      meRequest,
    ]);
    const users = usersRaw.map(asUser);
    let slangs = approvedRaw.map(asSlang);
    let notifications: AppNotification[] = [];
    if (currentUser) {
      if (currentUser.role === "admin") {
        // The admin list already holds every word, including the admin's own.
        slangs = (await api<Slang[]>("/api/admin/slangs")).map(asSlang);
      } else {
        const [mine, notes] = await Promise.all([
          api<Slang[]>("/api/slangs/me"),
          api<{ items: AppNotification[]; unreadCount: number }>("/api/notifications"),
        ]);
        slangs = mergeSlangs(slangs, mine.map(asSlang));
        notifications = notes.items ?? [];
      }
      if (!users.some((user) => user.id === currentUser.id)) users.push(currentUser);
    }
    const nextCategories = categories.length ? categories : [...DEFAULT_CATEGORIES];
    setState((current) => ({
      ...current,
      users,
      slangs,
      categories: nextCategories,
      notifications,
      currentUser,
    }));
    // Ads load after the page data so their requests don't queue in front of it. They never block the page.
    const ads = await loadAds(currentUser?.role === "admin").catch(() => emptyAds());
    // A draft from the Ads page editor wins over the saved one (the save may still be in flight).
    setState((current) => ({ ...current, ...ads, ...(previewDraft.current ?? {}) }));
    const unread = notifications.filter((item) => !item.read).length;
    return { username: currentUser?.username ?? null, unread };
  }, [loadAds]);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    refresh()
      .catch(() => pushToast("Can't reach the archive right now.", "error"))
      .finally(() => setReady(true));
  }, [refresh, pushToast]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      const keep = new Set<string>();
      for (const ad of [...state.ads, ...state.publishedAds]) {
        for (const creative of ad.creatives ?? []) if (creative.media?.key) keep.add(creative.media.key);
      }
      void pruneAdMedia(keep);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [state.ads, state.publishedAds, ready]);

  // Ad saves run one after another. Two saves of the same ad at once (for example "add picture" then
  // "remove picture" within a few seconds) let the slower one overwrite the newer change on the server.
  const adSaving = useRef<Promise<void>>(Promise.resolve());
  const flushAdPatches = useCallback(() => {
    window.clearTimeout(adTimer.current);
    const run = adSaving.current.then(async () => {
      // Read the queue when this save starts, so changes made while the previous save ran go out together.
      const batch = [...adPatches.current.entries()];
      adPatches.current.clear();
      for (const [id, updates] of batch) await api(`/api/ads/${id}`, { method: "PATCH", body: JSON.stringify(updates) });
    });
    adSaving.current = run.catch(() => undefined);
    return run;
  }, []);

  const queueAdPatch = useCallback(
    (id: string, updates: Record<string, unknown>) => {
      const body: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(updates)) body[key] = value === undefined ? null : value;
      adPatches.current.set(id, { ...adPatches.current.get(id), ...body });
      window.clearTimeout(adTimer.current);
      adTimer.current = window.setTimeout(() => {
        void flushAdPatches().catch(() => pushToast("The ad could not be saved.", "error"));
      }, 400);
    },
    [flushAdPatches, pushToast],
  );

  const currentUser = state.currentUser;
  const getUser = useCallback((id: string) => state.users.find((user) => user.id === id), [state.users]);
  const approved = useMemo(() => state.slangs.filter((slang) => slang.status === "approved"), [state.slangs]);
  const pending = useMemo(
    () => state.slangs.filter((slang) => slang.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.slangs],
  );
  const mySubmissions = useMemo(
    () =>
      currentUser
        ? state.slangs.filter((slang) => slang.authorId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [state.slangs, currentUser],
  );
  const notifications = useMemo(
    () =>
      currentUser
        ? state.notifications.filter((item) => item.userId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [state.notifications, currentUser],
  );
  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);

  const leaderRows = useMemo<LeaderRow[]>(() => {
    const map = new Map<string, LeaderRow>();
    for (const slang of approved) {
      const user = state.users.find((item) => item.id === slang.authorId);
      if (!user || user.role === "admin") continue;
      const row = map.get(user.id) ?? { user, totalViews: 0, approvedCount: 0 };
      row.totalViews += slang.views;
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
    async (email: string, password: string): Promise<Result> => {
      try {
        const body = await api<{ accessToken: string; user: Omit<User, "password"> }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        setToken(body.accessToken);
        const loaded = await refresh();
        const unread = loaded.unread;
        const username = body.user.username;
        pushToast(
          unread > 0
            ? `Welcome back, ${username}! You have ${unread} new notification${unread === 1 ? "" : "s"}.`
            : `Welcome back, ${username}!`,
        );
        return { ok: true, username };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  const signup = useCallback(
    async (username: string, email: string, password: string): Promise<Result> => {
      const name = username.trim();
      const mail = email.trim().toLowerCase();
      if (name.length < 5) return { ok: false, error: "Username must be at least 5 characters." };
      if (!/^[a-z0-9._%+\-]+@gmail\.com$/.test(mail)) return { ok: false, error: "Use a Gmail address (name@gmail.com)." };
      if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
      try {
        const body = await api<{ accessToken: string; user: Omit<User, "password"> }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({ username: name, email: mail, password }),
        });
        setToken(body.accessToken);
        await refresh();
        pushToast(`Account created. Welcome, ${name}!`);
        return { ok: true, username: name };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  const getGoogleAuthConfig = useCallback(async (redirectTo: string) => {
    const query = new URLSearchParams({ redirect_to: redirectTo }).toString();
    return api<{ mode: "supabase" | "local"; authorizeUrl?: string | null }>(`/api/auth/google/config?${query}`);
  }, []);

  const finishGoogleAuth = useCallback(
    async (body: { accessToken: string; user: Omit<User, "password">; isNewUser?: boolean }): Promise<Result & { isNewUser?: boolean }> => {
      setToken(body.accessToken);
      const loaded = await refresh();
      const username = body.user.username;
      if (body.isNewUser) {
        pushToast(`Account created. Welcome, ${username}!`);
      } else {
        const unread = loaded.unread;
        pushToast(
          unread > 0
            ? `Welcome back, ${username}! You have ${unread} new notification${unread === 1 ? "" : "s"}.`
            : `Welcome back, ${username}!`,
        );
      }
      return { ok: true, username, isNewUser: Boolean(body.isNewUser) };
    },
    [pushToast, refresh],
  );

  const loginWithGoogle = useCallback(
    async (email: string, name?: string): Promise<Result & { isNewUser?: boolean }> => {
      try {
        const body = await api<{ accessToken: string; user: Omit<User, "password">; isNewUser?: boolean }>("/api/auth/google", {
          method: "POST",
          body: JSON.stringify({ email: email.trim().toLowerCase(), name: name?.trim() || undefined }),
        });
        return finishGoogleAuth(body);
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [finishGoogleAuth],
  );

  const completeGoogleSupabase = useCallback(
    async (accessToken: string): Promise<Result & { isNewUser?: boolean }> => {
      try {
        const body = await api<{ accessToken: string; user: Omit<User, "password">; isNewUser?: boolean }>("/api/auth/google/callback", {
          method: "POST",
          body: JSON.stringify({ accessToken }),
        });
        return finishGoogleAuth(body);
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [finishGoogleAuth],
  );

  const logout = useCallback(() => {
    setToken(null);
    setState((current) => ({ ...current, currentUser: null, notifications: [] }));
    void refresh();
    pushToast("Logged out.");
  }, [pushToast, refresh]);

  const forgotPassword = useCallback(async (email: string): Promise<Result> => {
    try {
      await api<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase(), redirectTo: `${window.location.origin}/reset-password` }),
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: problem(error) };
    }
  }, []);

  const resetPassword = useCallback(async (token: string, password: string): Promise<Result> => {
    try {
      await api<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: problem(error), linkInvalid: error instanceof ApiError && error.status === 410 };
    }
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<Result> => {
      try {
        const body = await api<{ accessToken: string }>("/api/auth/change-password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        // Keep the user signed in with the session issued for the new password.
        setToken(body.accessToken);
        pushToast("Password changed.");
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast],
  );

  const submit = useCallback(
    async (input: SubmitInput): Promise<Result> => {
      if (!currentUser) return { ok: false, error: "Log in to submit a slang." };
      try {
        await api("/api/slangs", { method: "POST", body: JSON.stringify(input) });
        await refresh();
        pushToast(currentUser.role === "admin" ? "Published to the archive." : "Submitted. An admin will review it.");
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [currentUser, pushToast, refresh],
  );

  const resubmit = useCallback(
    async (id: string, input: SubmitInput): Promise<Result> => {
      try {
        await api(`/api/slangs/${id}`, { method: "PUT", body: JSON.stringify(input) });
        await refresh();
        pushToast("Sent back for review.");
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  const approve = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await api(`/api/admin/slangs/${id}/approve`, { method: "POST" });
        await refresh();
        pushToast("Approved. It's now live in the archive.");
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  const reject = useCallback(
    async (id: string, reason: string): Promise<Result> => {
      try {
        await api(`/api/admin/slangs/${id}/reject`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
        await refresh();
        pushToast("Rejected. The user will see the reason.");
        return { ok: true };
      } catch (error) {
        // The Review dialog stays open and shows this error.
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  // The API decides what counts (GA-33): a signed-in user once per word, a guest once per word
  // every 24 hours. This only skips asking again for the same word and viewer in one session.
  const viewerId = state.currentUser?.id ?? "guest";
  const recordView = useCallback((id: string) => {
    const seenKey = `${viewerId}:${id}`;
    try {
      const seen: string[] = JSON.parse(sessionStorage.getItem(VIEWED_KEY) ?? "[]");
      if (seen.includes(seenKey)) return;
      sessionStorage.setItem(VIEWED_KEY, JSON.stringify([...seen, seenKey]));
    } catch {
      return;
    }
    const visitor = visitorId();
    void api<{ views: number }>(`/api/slangs/${id}/view`, {
      method: "POST",
      headers: visitor ? { "X-Visitor-Id": visitor } : undefined,
    })
      .then((body) => {
        setState((current) => ({
          ...current,
          slangs: current.slangs.map((slang) => (slang.id === id ? { ...slang, views: body.views } : slang)),
        }));
      })
      .catch(() => undefined);
  }, [viewerId]);

  const startQuiz = useCallback(() => api<QuizRound>("/api/quiz/rounds", { method: "POST" }), []);
  const answerQuiz = useCallback(
    (roundId: string, index: number, choice: number) =>
      api<QuizAnswer>(`/api/quiz/rounds/${encodeURIComponent(roundId)}/answer`, {
        method: "POST",
        body: JSON.stringify({ index, choice }),
      }),
    [],
  );
  const loadQuizHistory = useCallback(() => api<QuizRoundSummary[]>("/api/quiz/rounds"), []);
  const getQuizRound = useCallback(
    (roundId: string) => api<QuizRound>(`/api/quiz/rounds/${encodeURIComponent(roundId)}`),
    [],
  );
  const loadQuizLeaderboard = useCallback(() => api<QuizLeaderboard>("/api/quiz/leaderboard"), []);
  const createBeeRoom = useCallback(
    (input: { character: BeeCharacter; rounds: 3 | 5; difficulty: BeeDifficulty }) =>
      api<BeeRoom>("/api/bee/rooms", { method: "POST", body: JSON.stringify(input) }),
    [],
  );
  const getBeeRoom = useCallback((code: string) => api<BeeRoom>(`/api/bee/rooms/${encodeURIComponent(code)}`), []);
  const beeMove = useCallback(
    (code: string, move: BeeMove, body?: object) =>
      api<BeeRoom>(`/api/bee/rooms/${encodeURIComponent(code)}/${move}`, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      }),
    [],
  );
  const getBeeSay = useCallback(
    (code: string, turn: number) =>
      api<{ word: string; sentence: string }>(`/api/bee/rooms/${encodeURIComponent(code)}/say?turn=${turn}`),
    [],
  );
  const loadBeeLeaderboard = useCallback(() => api<BeeLeaderboard>("/api/bee/leaderboard"), []);

  const resetDemo = useCallback(() => {
    void (async () => {
      try {
        sessionStorage.removeItem(VIEWED_KEY);
      } catch {
        /* ignore */
      }
      try {
        await api("/api/demo/reset", { method: "POST" });
        await refresh();
        pushToast("Demo data reset.");
      } catch (error) {
        pushToast(problem(error), "error");
      }
    })();
  }, [pushToast, refresh]);

  const markNotificationRead = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => (item.id === id ? { ...item, read: true } : item)),
    }));
    void api(`/api/notifications/${id}/read`, { method: "POST" }).catch(() => undefined);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => ({ ...item, read: true })),
    }));
    void api("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
  }, []);

  const checkCategoryName = useCallback(
    (raw: string, ignore: string | undefined, allowSimilar: boolean): Result & { name: string } => {
      const check = checkCategoryRules(raw, state.categories, ignore);
      if (!check.ok) return { ok: false, error: check.error, name: check.name };
      if (check.similar && !allowSimilar) {
        return {
          ok: false,
          error: `Looks a lot like "${check.similar}". Check it isn't the same category.`,
          similar: check.similar,
          name: check.name,
        };
      }
      return { ok: true, name: check.name };
    },
    [state.categories],
  );

  const addCategory = useCallback(
    async (raw: string, allowSimilar = false): Promise<Result> => {
      if (currentUser?.role !== "admin") return { ok: false, error: "Only admins can manage categories." };
      const check = checkCategoryName(raw, undefined, allowSimilar);
      if (!check.ok) return check;
      try {
        await api("/api/admin/categories", { method: "POST", body: JSON.stringify({ name: check.name }) });
        await refresh();
        pushToast(`Category "${check.name}" added.`);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [checkCategoryName, currentUser, pushToast, refresh],
  );

  const renameCategory = useCallback(
    async (from: string, raw: string, allowSimilar = false): Promise<Result> => {
      if (currentUser?.role !== "admin") return { ok: false, error: "Only admins can manage categories." };
      const check = checkCategoryName(raw, from, allowSimilar);
      if (!check.ok) return check;
      try {
        await api("/api/admin/categories", { method: "PATCH", body: JSON.stringify({ current: from, name: check.name }) });
        await refresh();
        if (check.name !== from) pushToast(`Renamed "${from}" to "${check.name}".`);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [checkCategoryName, currentUser, pushToast, refresh],
  );

  const removeCategory = useCallback(
    async (name: string, moveTo: string): Promise<Result> => {
      if (currentUser?.role !== "admin") return { ok: false, error: "Only admins can manage categories." };
      try {
        const body = await api<{ moved: number }>("/api/admin/categories/remove", {
          method: "POST",
          body: JSON.stringify({ name, moveTo }),
        });
        await refresh();
        const moved = body.moved ?? 0;
        pushToast(moved ? `Removed "${name}". ${moved} word${moved === 1 ? "" : "s"} moved to "${moveTo}".` : `Removed "${name}".`);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [currentUser, pushToast, refresh],
  );

  const updateSlang = useCallback(
    async (id: string, input: SubmitInput): Promise<Result> => {
      try {
        await api(`/api/admin/slangs/${id}`, { method: "PUT", body: JSON.stringify(input) });
        await refresh();
        pushToast(`Saved changes to "${input.word.trim()}".`);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh],
  );

  const deleteSlang = useCallback(
    async (id: string): Promise<Result> => {
      const target = state.slangs.find((slang) => slang.id === id);
      try {
        await api(`/api/admin/slangs/${id}`, { method: "DELETE" });
        await refresh();
        pushToast(`Deleted "${target?.word ?? "word"}".`);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: problem(error) };
      }
    },
    [pushToast, refresh, state.slangs],
  );

  const getBySlug = useCallback(
    (slug: string) => state.slangs.find((slang) => slang.slug === slug && slang.status === "approved"),
    [state.slangs],
  );

  const getZoneAds = useCallback(
    (zone: string, draft = false): Ad[] => {
      const ids = (draft ? state.adPlacements : state.publishedPlacements)[zone] ?? [];
      const pool = draft ? state.ads : state.publishedAds;
      const now = Date.now();
      const out: Ad[] = [];
      for (const id of ids) {
        const ad = pool.find((item) => item.id === id);
        if (!ad) continue;
        if (draft ? ad.active : isAdLive(ad, now)) out.push(ad);
      }
      return out;
    },
    [state.ads, state.publishedAds, state.adPlacements, state.publishedPlacements],
  );

  const createAd = useCallback(
    async (name: string, size: AdSize): Promise<string> => {
      try {
        await flushAdPatches();
        const saved = await api<Ad>("/api/ads", { method: "POST", body: JSON.stringify({ name: name.trim(), size }) });
        setState((current) => ({ ...current, ads: [...current.ads, saved] }));
        pushToast(`Ad "${saved.name}" created.`);
        return saved.id;
      } catch (error) {
        pushToast(problem(error), "error");
        return "";
      }
    },
    [flushAdPatches, pushToast],
  );

  const updateAd = useCallback(
    (id: string, updates: Partial<Pick<Ad, "name" | "size" | "customW" | "customH" | "creatives" | "startsAt" | "durationDays">>) => {
      setState((current) => ({
        ...current,
        ads: current.ads.map((ad) => (ad.id === id ? { ...ad, ...updates } : ad)),
      }));
      queueAdPatch(id, updates);
    },
    [queueAdPatch],
  );

  const toggleAd = useCallback(
    (id: string) => {
      setState((current) => ({
        ...current,
        ads: current.ads.map((ad) => (ad.id === id ? { ...ad, active: !ad.active } : ad)),
      }));
      void api<Ad>(`/api/ads/${id}/toggle`, { method: "POST" }).catch(() => pushToast("The ad could not be saved.", "error"));
    },
    [pushToast],
  );

  const deleteAd = useCallback(
    (id: string) => {
      setState((current) => ({
        ...current,
        ads: current.ads.filter((ad) => ad.id !== id),
        adPlacements: Object.fromEntries(
          Object.entries(current.adPlacements)
            .map(([zone, ids]) => [zone, ids.filter((item) => item !== id)] as const)
            .filter(([, ids]) => ids.length),
        ),
      }));
      void api(`/api/ads/${id}`, { method: "DELETE" }).catch(() => pushToast("The ad could not be deleted.", "error"));
    },
    [pushToast],
  );

  const uploadAdMedia = useCallback(
    (file: File) =>
      api<AdMedia>(`/api/ads/media?name=${encodeURIComponent(file.name.slice(0, 200))}`, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      }),
    [],
  );

  const placeAd = useCallback(
    (zone: string, adId: string) => {
      setState((current) => {
        const existing = current.adPlacements[zone] ?? [];
        if (existing.includes(adId)) return current;
        return { ...current, adPlacements: { ...current.adPlacements, [zone]: [...existing, adId] } };
      });
      void api(`/api/ads/placements/${encodeURIComponent(zone)}`, { method: "PUT", body: JSON.stringify({ adId }) }).catch(() =>
        pushToast("The slot could not be saved.", "error"),
      );
    },
    [pushToast],
  );

  const removeAdFromZone = useCallback(
    (zone: string, adId?: string) => {
      setState((current) => {
        const placements = { ...current.adPlacements };
        const rest = adId ? (placements[zone] ?? []).filter((item) => item !== adId) : [];
        if (rest.length) placements[zone] = rest;
        else delete placements[zone];
        return { ...current, adPlacements: placements };
      });
      const query = adId ? `?adId=${encodeURIComponent(adId)}` : "";
      void api(`/api/ads/placements/${encodeURIComponent(zone)}${query}`, { method: "DELETE" }).catch(() =>
        pushToast("The slot could not be saved.", "error"),
      );
    },
    [pushToast],
  );

  const publishPlacements = useCallback(async (): Promise<boolean> => {
    try {
      await flushAdPatches();
      const body = await api<{ published: boolean; issues: { message: string }[]; state: AdsState | null }>("/api/ads/publish", {
        method: "POST",
      });
      if (!body.published || !body.state) {
        pushToast(body.issues?.[0]?.message ?? "Couldn't publish these ads.", "error");
        return false;
      }
      setState((current) => ({ ...current, ...body.state }));
      return true;
    } catch (error) {
      pushToast(problem(error), "error");
      return false;
    }
  }, [flushAdPatches, pushToast]);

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
    getBySlug,
    getZoneAds,
    login,
    signup,
    getGoogleAuthConfig,
    loginWithGoogle,
    completeGoogleSupabase,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
    submit,
    resubmit,
    approve,
    reject,
    recordView,
    startQuiz,
    answerQuiz,
    loadQuizHistory,
    getQuizRound,
    loadQuizLeaderboard,
    createBeeRoom,
    getBeeRoom,
    beeMove,
    getBeeSay,
    loadBeeLeaderboard,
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
    uploadAdMedia,
    placeAd,
    removeAdFromZone,
    publishPlacements,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used within StoreProvider");
  return store;
}
