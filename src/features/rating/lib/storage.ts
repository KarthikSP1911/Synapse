import type { LocalStore } from "@/features/offline/lib/guest/api";
import { INITIAL_RATING, updateRating, type RatingResult } from "./elo";

/**
 * Ratings on this device, next to the viewer's other data under the same per-viewer key. Like an unfinished game, they stay on
 * the device they were earned on: they are worked out from finished sessions here and are not uploaded.
 */

const MAX_REMEMBERED = 300;

interface Stored {
  ratings: Record<string, number>;
  /** Sessions already counted, so saving the same one twice cannot move the rating twice. */
  counted: string[];
}

const keyFor = (store: LocalStore): string => `${store.key}:ratings`;

function read(store: LocalStore): Stored {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(keyFor(store)) ?? "null");
    if (raw && typeof raw === "object") {
      const { ratings, counted } = raw as Partial<Stored>;
      if (ratings && typeof ratings === "object" && Array.isArray(counted)) {
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(ratings)) if (typeof v === "number" && Number.isFinite(v)) clean[k] = v;
        return { ratings: clean, counted: counted.filter((c): c is string => typeof c === "string") };
      }
    }
  } catch {
    // Storage unavailable or corrupt: start from the initial rating.
  }
  return { ratings: {}, counted: [] };
}

/** All ratings by item key (`skill:addition`, `game:queens`); an item that was never rated has none. */
export const loadRatings = (store: LocalStore): Record<string, number> => read(store).ratings;

/** Counts one finished session towards an item's rating. `sessionId` makes it safe to call twice. Never throws. */
export function recordRating(store: LocalStore | null, itemKey: string, sessionId: string, result: RatingResult | null): void {
  if (!store || !result) return;
  try {
    const data = read(store);
    const id = `${itemKey}:${sessionId}`;
    if (data.counted.includes(id)) return;
    data.ratings[itemKey] = updateRating(data.ratings[itemKey] ?? INITIAL_RATING, result);
    data.counted = [...data.counted, id].slice(-MAX_REMEMBERED);
    localStorage.setItem(keyFor(store), JSON.stringify(data));
  } catch {
    // The rating is a nicety; a full or blocked storage must never get in the way of saving the session.
  }
}
