/**
 * The hub cards opened most recently on this device (their `ratingKey`s, newest first), for the "Jump back in" row of the new home
 * layout. Recorded whichever layout is in use, so switching to the new one has something to show straight away.
 */

const RECENT_KEY = "mathz:hub:recent";
export const MAX_RECENT = 4;

/** Keeps only strings, without repeats, newest first, at most `MAX_RECENT`. Pure, for tests. */
export function parseRecent(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((k): k is string => typeof k === "string" && k.length > 0))].slice(0, MAX_RECENT);
}

export function loadRecent(): string[] {
  try {
    return parseRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "null"));
  } catch {
    return [];
  }
}

export function recordRecent(key: string): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(parseRecent([key, ...loadRecent()])));
  } catch {
    // Not remembered; the row just shows less.
  }
}
