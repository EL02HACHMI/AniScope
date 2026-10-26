import { useSyncExternalStore } from "react";
import {
  PASSPORT_STORAGE_KEY,
  emptyPassport,
  parsePassport,
  setRating,
  toggleWatchlist,
  trackViewed,
  type PassportRecord,
} from "../shared/passport";
import type { Anime } from "../shared/types";

/**
 * Browser-local passport store. The record never leaves the device: the only
 * persistence is `localStorage`, with an in-memory fallback when storage is
 * unavailable (private modes, disabled storage). Cross-tab updates stay in
 * sync through the `storage` event.
 */

const listeners = new Set<() => void>();
let cached: PassportRecord | null = null;
let memoryOnly: PassportRecord | null = null;

function readStorage(): PassportRecord {
  // getSnapshot must return the same object until the store changes;
  // a fresh emptyPassport() per call makes React loop (error #185).
  if (cached) return cached;
  if (typeof window === "undefined") return emptyPassport();
  let next = emptyPassport();
  try {
    const raw = window.localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (raw) next = parsePassport(JSON.parse(raw)) || emptyPassport();
  } catch {
    /* Storage unavailable or unreadable: keep the empty record. */
  }
  cached = next;
  return next;
}

function current(): PassportRecord {
  return memoryOnly || readStorage();
}

function commit(next: PassportRecord) {
  cached = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(next));
      memoryOnly = null;
    } catch {
      // Storage may be full or blocked; keep the session in memory only.
      memoryOnly = next;
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PASSPORT_STORAGE_KEY || event.key === null) {
        cached = null;
        memoryOnly = null;
        listeners.forEach((other) => other());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Server snapshots must be stable; passport UI renders on the client only. */
const EMPTY_SNAPSHOT = emptyPassport();
function serverSnapshot(): PassportRecord {
  return EMPTY_SNAPSHOT;
}

export const passportStore = {
  current,
  subscribe,
  trackViewed(anime: Anime) {
    commit(trackViewed(current(), anime, new Date().toISOString()));
  },
  toggleWatchlist(anime: Anime) {
    commit(toggleWatchlist(current(), anime, new Date().toISOString()));
  },
  setRating(anime: Anime, rating: number | null) {
    commit(setRating(current(), anime, rating, new Date().toISOString()));
  },
  replace(record: PassportRecord) {
    commit(record);
  },
  clear() {
    commit(emptyPassport());
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(PASSPORT_STORAGE_KEY);
      } catch {
        /* Storage already unavailable; memory copy was reset above. */
      }
    }
  },
  /** Raw string for the JSON export button. */
  export(): string {
    return JSON.stringify(current(), null, 2);
  },
};

/** Reactive passport record for React components. */
export function usePassport(): PassportRecord {
  return useSyncExternalStore(subscribe, current, serverSnapshot);
}

/** True when the current record already contains this anime. */
export function passportHas(
  record: PassportRecord,
  list: "watchlist" | "ratings",
  id: string,
): boolean {
  return record[list].some((row) => row.id === id);
}
