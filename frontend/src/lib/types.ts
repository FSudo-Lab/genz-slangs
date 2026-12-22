export type Role = "user" | "admin";

export type SlangStatus = "pending" | "approved" | "rejected";

/** Category names are managed by admins in the Word Library, so any name is allowed. */
export type Category = string;

/** Starting categories. The live list lives in the store (`useStore().categories`). */
export const DEFAULT_CATEGORIES: Category[] = [
  "Vibes",
  "Internet",
  "Relationships",
  "Compliments",
  "Pinoy",
  "Gaming",
  "Other",
];

export interface User {
  id: string;
  username: string;
  email: string;
  password: string; // MOCK ONLY — seed data. Real app: Supabase Auth, never store plaintext.
  role: Role;
  joinedAt: string; // ISO
}

/** GA-39: optional grammar label for a slang entry. */
export type PartOfSpeech = "noun" | "verb" | "adjective" | "adverb" | "interjection" | "phrase";

export interface Slang {
  id: string;
  slug: string;
  word: string;
  meaning: string;
  example: string;
  origin: string;
  category: Category;
  /** GA-39: null or missing when the author left it out. */
  partOfSpeech?: PartOfSpeech | null;
  /** GA-39: how it sounds, as the author wrote it ("" when left out). */
  pronunciation?: string;
  relatedIds?: string[];
  authorId: string;
  status: SlangStatus;
  views: number;
  createdAt: string; // ISO
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface SubmitInput {
  word: string;
  meaning: string;
  example: string;
  origin: string;
  category: Category;
  partOfSpeech?: PartOfSpeech | null;
  pronunciation?: string;
  relatedIds?: string[];
}

export type NotificationType = "submitted" | "approved" | "rejected";

/** In-app notification for a registered user about one of their submissions. */
export interface AppNotification {
  id: string;
  userId: string; // recipient
  slangId: string;
  slug: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string; // ISO
  read: boolean;
}

export interface LeaderRow {
  user: User;
  totalViews: number;
  approvedCount: number;
}

/* ---------- GA-38 slang quiz ---------- */
export type QuizType = "meaning" | "word" | "blank";

/** A quiz question. The answer fields are filled only after it has been answered. */
export interface QuizQuestion {
  index: number;
  type: QuizType;
  prompt: string;
  choices: string[];
  chosenIndex: number | null;
  answerIndex: number | null;
  correct: boolean | null;
  word: string | null;
  slug: string | null;
}

export interface QuizRound {
  id: string;
  questions: QuizQuestion[];
  score: number;
  answered: number;
  total: number;
  finished: boolean;
}

/** One past round in the player's history. */
export interface QuizRoundSummary {
  id: string;
  score: number;
  answered: number;
  total: number;
  finished: boolean;
  createdAt: string;
  finishedAt: string | null;
}

export interface QuizAnswer {
  question: QuizQuestion;
  score: number;
  answered: number;
  total: number;
  finished: boolean;
}

export interface QuizLeaderRow {
  user: { id: string; username: string };
  /** Total correct answers across every round. */
  score: number;
  answered: number;
  rounds: number;
}

export interface QuizLeaderboard {
  top: QuizLeaderRow[];
  me: QuizLeaderRow | null;
  myRank: number | null;
}

/* ---------- GA-38 Slang Spelling Bee (online, part of the quiz) ---------- */
export type BeeCharacter = "fox" | "bot" | "cat" | "frog" | "ghost" | "blob";
export type BeeDifficulty = "easy" | "normal" | "hard" | "mixed";
export type BeeStatus = "lobby" | "playing" | "finished" | "closed";

export interface BeePlayer {
  id: string;
  username: string;
  character: BeeCharacter;
  score: number;
  left: boolean;
  host: boolean;
  /** Set by the API when the game finishes: top score among players who stayed (a player left alone wins). */
  winner: boolean;
}

/** A turn. `word`, `answer` and the result are filled only once the turn is over. */
export interface BeeTurn {
  index: number;
  round: number;
  playerId: string;
  meaning: string;
  example: string | null;
  /** The word's shape: `_` per letter, other characters kept, hinted letters shown. */
  pattern: string;
  hints: number;
  maxHints: number;
  startedAt: string | null;
  deadline: string | null;
  ended: boolean;
  word: string | null;
  slug: string | null;
  answer: string | null;
  correct: boolean | null;
  points: number | null;
  timedOut: boolean;
  skipped: boolean;
}

export interface BeeRoom {
  code: string;
  status: BeeStatus;
  hostId: string;
  rounds: number;
  difficulty: BeeDifficulty;
  players: BeePlayer[];
  totalTurns: number;
  turnSeconds: number;
  current: number;
  turn: BeeTurn | null;
  played: BeeTurn[];
  version: number;
  serverNow: string;
  nextCode: string | null;
}

export type BeeMove = "join" | "character" | "settings" | "start" | "hint" | "answer" | "leave" | "again";

export interface BeeLeaderRow {
  user: { id: string; username: string };
  points: number;
  wins: number;
  games: number;
}

export interface BeeLeaderboard {
  top: BeeLeaderRow[];
  me: BeeLeaderRow | null;
  myRank: number | null;
}

export interface Result {
  ok: boolean;
  error?: string;
  /** Password reset: the link is invalid, expired, or already used (a new one is needed). */
  linkInvalid?: boolean;
  /** Category checks: an existing category the new name looks like. The caller can confirm and retry. */
  similar?: string;
  /** Set after a successful login so the screen can greet the account. */
  username?: string;
}

export type AdSize = "leaderboard" | "rectangle" | "banner";

/** An ad's image, GIF or video. Uploads live in the browser's IndexedDB cache (key); small built-in samples are inline (url). */
export interface AdMedia {
  type: "image" | "video";
  key?: string;
  url?: string;
  name?: string;
}

/** One picture/GIF/video plus the page it opens when clicked. */
export interface AdCreative {
  id: string;
  media?: AdMedia;
  linkUrl?: string;
}

export interface Ad {
  id: string;
  name: string;
  size: AdSize;
  /** @deprecated ignored: each slot has a fixed size (see slotSize in adZones). Kept so older saves still load. */
  customW?: number;
  /** @deprecated see customW. */
  customH?: number;
  active: boolean;
  createdAt: string;
  /** Pictures/videos this ad rotates through, each with its own link. They travel with the ad to every slot. */
  creatives?: AdCreative[];
  /** @deprecated single creative from older saves; migrated into `creatives` on load. */
  media?: AdMedia;
  /** @deprecated see `media`. */
  linkUrl?: string;
  /** Optional run window: starts at the beginning of this local date (YYYY-MM-DD) and lasts this many days. */
  startsAt?: string;
  durationDays?: number;
}
