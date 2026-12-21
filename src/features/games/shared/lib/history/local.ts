import type { LocalStore } from "@/features/offline/lib/guest/api";
import { recordActivityDay } from "@/features/offline/lib/activity-days";
import { awardGrants } from "@/features/rewards/lib/service";
import type { Grant } from "@/features/rewards/lib/types";
import type { RatingResult } from "@/features/rating/lib/elo";
import { recordRating } from "@/features/rating/lib/storage";

/**
 * Finished-game history on this device, shared by the games that keep their own history (MindSprint, Number
 * Recall). It lives next to the practice history under the same per-viewer key, with a suffix per game: a guest's
 * stays in the browser for good, a signed-in user's is the offline copy of their account and is uploaded by
 * `./sync.ts`. Sessions are small, so plain JSON is enough. Only finished sessions are saved.
 */

/** Oldest sessions beyond this are dropped from the device (never one that has not been uploaded yet, up to a hard cap). */
export const MAX_STORED_SESSIONS = 100;
const MAX_UNSYNCED_SESSIONS = 300;

export interface HistoryItem {
  /** Random id that makes uploads idempotent. */
  clientId: string;
  startedAt: number;
  endedAt: number;
}

/** A stored session; `synced: false` marks one the server has not confirmed yet (signed-in stores only). */
export type Stored<T> = T & { synced?: false };

interface LocalHistoryOptions<T extends HistoryItem> {
  /** Appended to the store's key: `mathz:user:v1:5` becomes `mathz:user:v1:5:<suffix>`. */
  suffix: string;
  /** A strictly validated copy of untrusted stored data, or null if it is not a valid session. */
  parse: (raw: unknown) => T | null;
  /** Whether a saved session is a day of activity for the streak (default: every saved session is). */
  countsAsActivity?: (session: T) => boolean;
  /**
   * The coins a saved session earns (see `src/features/rewards`). Credited as the session is saved, and again, harmlessly, if
   * the same session is saved twice: every reward has a key made from the session, and a key pays only once.
   */
  grants?: (session: T) => Grant[];
  /** What a saved session says about the player's skill (see `src/features/rating`); null when it is too short to judge. Counted once per session. */
  rating?: (session: T) => RatingResult | null;
  /** The rating this game's results move, e.g. `game:queens`. Required with `rating`. */
  ratingKey?: string;
}

export function createLocalHistory<T extends HistoryItem>({ suffix, parse, countsAsActivity, grants, rating, ratingKey }: LocalHistoryOptions<T>) {
  const keyFor = (storeKey: string): string => `${storeKey}:${suffix}`;

  function read(key: string): Stored<T>[] {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (!Array.isArray(raw)) return [];
      const sessions: Stored<T>[] = [];
      for (const item of raw) {
        const data = parse(item);
        if (!data) continue;
        sessions.push((item as { synced?: unknown }).synced === false ? { ...data, synced: false } : data);
      }
      return sessions.sort((a, b) => a.startedAt - b.startedAt);
    } catch {
      // Storage unavailable or corrupt: start empty.
      return [];
    }
  }

  function trim(sessions: Stored<T>[]): Stored<T>[] {
    if (sessions.length <= MAX_STORED_SESSIONS) return sessions;
    let excess = sessions.length - MAX_STORED_SESSIONS;
    const kept = sessions.filter((s) => {
      if (excess > 0 && s.synced !== false) {
        excess -= 1;
        return false;
      }
      return true;
    });
    return kept.length > MAX_UNSYNCED_SESSIONS ? kept.slice(-MAX_UNSYNCED_SESSIONS) : kept;
  }

  function write(key: string, sessions: Stored<T>[]): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(trim(sessions)));
      return true;
    } catch {
      return false;
    }
  }

  const load = (store: LocalStore): Stored<T>[] => read(keyFor(store.key));

  return {
    keyFor,
    load,

    /** How many sessions under this store key still have to be uploaded. */
    pendingCountAt: (storeKey: string): number => read(keyFor(storeKey)).filter((s) => s.synced === false).length,

    /**
     * Saves a finished session. Safe to repeat: one already stored (same client id) is left as it is. Returns false if
     * the browser refused. A guest's day is noted for their streak (see `activity-days.ts`) as the session is saved,
     * because the history itself is trimmed.
     */
    save(store: LocalStore, data: T): boolean {
      const key = keyFor(store.key);
      const sessions = read(key);
      // Already saved (a retry, a second tab): nothing to store, but the reward is checked again in case the first attempt could not be recorded.
      if (sessions.some((s) => s.clientId === data.clientId)) {
        if (grants) awardGrants(store, grants(data));
        return true;
      }
      sessions.push(store.syncable ? { ...data, synced: false } : data);
      const saved = write(key, sessions);
      if (saved && (countsAsActivity?.(data) ?? true)) recordActivityDay(store, data.endedAt);
      if (saved && grants) awardGrants(store, grants(data));
      if (saved && rating && ratingKey) recordRating(store, ratingKey, data.clientId, rating(data));
      return saved;
    },

    /** Sessions the server has not confirmed yet. */
    pending: (store: LocalStore): Stored<T>[] => (store.syncable ? load(store).filter((s) => s.synced === false) : []),

    /** Marks sessions as uploaded. Re-reads first, so a session saved while the upload was in flight is not lost. */
    markSynced(store: LocalStore, clientIds: readonly string[]): void {
      const key = keyFor(store.key);
      const done = new Set(clientIds);
      write(
        key,
        read(key).map((s) => {
          if (!done.has(s.clientId)) return s;
          const uploaded = { ...s };
          delete uploaded.synced;
          return uploaded;
        })
      );
    },

    /** Adds sessions the account holds that this device does not (history from another device), already marked as uploaded. */
    mergeRemote(store: LocalStore, remote: readonly T[]): number {
      const key = keyFor(store.key);
      const sessions = read(key);
      const have = new Set(sessions.map((s) => s.clientId));
      const fresh = remote.filter((s) => !have.has(s.clientId));
      if (fresh.length === 0) return 0;
      write(key, [...sessions, ...fresh].sort((a, b) => a.startedAt - b.startedAt));
      return fresh.length;
    },
  };
}
