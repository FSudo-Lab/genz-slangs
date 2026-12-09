import { useEffect, useState } from "react";
import type { AdMedia } from "./types";

/**
 * Data cache for ad creatives (images, GIFs, videos).
 * localStorage tops out around 5 MB for the whole app, so uploads are stored as Blobs in IndexedDB
 * and ads only keep a short key. Everything here fails soft: if IndexedDB is unavailable the
 * promise rejects and the caller shows an error instead of silently losing the file.
 */
const DB_NAME = "gen-archives-ad-media";
const STORE = "media";
const PRUNE_GRACE_MS = 60_000; // never prune a file saved in the last minute (its ad may not be committed yet)

interface MediaRecord {
  key: string;
  blob: Blob;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB is not available"));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = work(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const urlCache = new Map<string, string>();

/** Save an uploaded file and return the key to store on the ad. */
export async function saveAdMedia(blob: Blob): Promise<string> {
  const key = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const record: MediaRecord = { key, blob, savedAt: Date.now() };
  await run("readwrite", (s) => s.put(record));
  return key;
}

/** An object URL for a saved file (cached per key), or null when it no longer exists. */
export async function getAdMediaUrl(key: string): Promise<string | null> {
  const cached = urlCache.get(key);
  if (cached) return cached;
  const record = await run<MediaRecord | undefined>("readonly", (s) => s.get(key));
  if (!record) return null;
  const url = URL.createObjectURL(record.blob);
  urlCache.set(key, url);
  return url;
}

/** Delete saved files that no ad (draft or published) points at any more. */
export async function pruneAdMedia(keep: Set<string>): Promise<void> {
  const keys = await run<IDBValidKey[]>("readonly", (s) => s.getAllKeys());
  for (const key of keys) {
    if (typeof key !== "string" || keep.has(key)) continue;
    const record = await run<MediaRecord | undefined>("readonly", (s) => s.get(key));
    if (record && Date.now() - record.savedAt < PRUNE_GRACE_MS) continue;
    await run("readwrite", (s) => s.delete(key));
    const url = urlCache.get(key);
    if (url) {
      URL.revokeObjectURL(url);
      urlCache.delete(key);
    }
  }
}

/** Resolve an ad's media to something an <img> or <video> can load. */
export function useAdMediaUrl(media: AdMedia | undefined | null): string | null {
  const key = media?.key;
  const inline = media?.url ?? null;
  const [resolved, setResolved] = useState<{ key: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    getAdMediaUrl(key)
      .then((url) => alive && setResolved({ key, url }))
      .catch(() => alive && setResolved({ key, url: null }));
    return () => {
      alive = false;
    };
  }, [key]);

  if (inline) return inline;
  return key && resolved?.key === key ? resolved.url : null;
}
