export type Role = "user" | "admin";

export type SlangStatus = "pending" | "approved" | "rejected";

export type Category =
  | "Vibes"
  | "Internet"
  | "Relationships"
  | "Compliments"
  | "Pinoy"
  | "Gaming"
  | "Other";

export const CATEGORIES: Category[] = [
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

export interface Slang {
  id: string;
  slug: string;
  word: string;
  meaning: string;
  example: string;
  origin: string;
  category: Category;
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

export interface Result {
  ok: boolean;
  error?: string;
}

export type AdSize = "leaderboard" | "rectangle" | "banner";

export interface Ad {
  id: string;
  name: string;
  size: AdSize;
  customW?: number;
  customH?: number;
  active: boolean;
  createdAt: string;
}

export interface PlacementMedia {
  mediaUrl: string;
  mediaType: "image" | "video";
}
