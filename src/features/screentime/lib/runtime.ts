import type { LocalStore } from "@/features/offline/lib/guest/api";
import { browserTimeZone } from "@/features/progress/lib/streak";
import { breakIntervalMs } from "./preferences";
import { saveTimeRecords } from "./storage";
import { ScreenTimeTracker } from "./tracker";

/**
 * The one tracker of this page, created on first use in the browser, and where its records are saved: the viewer's
 * local store (set by `ScreenTimeTracker` the component). Nobody signed in: time is counted but not kept.
 */

const newClientId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

let tracker: ScreenTimeTracker | null = null;
let store: LocalStore | null = null;
const breakListeners = new Set<(playedMs: number) => void>();
const savedListeners = new Set<() => void>();

export function screenTime(): ScreenTimeTracker {
  tracker ??= new ScreenTimeTracker(
    {
      timeZone: browserTimeZone(),
      newId: newClientId,
      breakAfterMs: breakIntervalMs,
      onBreakDue: (ms) => breakListeners.forEach((fn) => fn(ms)),
    },
    Date.now()
  );
  return tracker;
}

/** Saves what has been counted so far. */
export function flushScreenTime(now: number = Date.now()): void {
  if (!tracker) return;
  const records = tracker.drain(now);
  if (records.length === 0 || !store) return;
  saveTimeRecords(store, records, now);
  savedListeners.forEach((fn) => fn());
}

/** Whose store counted time goes to. What was counted before a change of viewer is saved to the previous one. */
export function setScreenTimeStore(next: LocalStore | null): void {
  if (next?.key === store?.key) return;
  flushScreenTime();
  store = next;
}

export function onBreakDue(fn: (playedMs: number) => void): () => void {
  breakListeners.add(fn);
  return () => breakListeners.delete(fn);
}

/** Called after each save, so an open Screen time page can update. */
export function onScreenTimeSaved(fn: () => void): () => void {
  savedListeners.add(fn);
  return () => savedListeners.delete(fn);
}
