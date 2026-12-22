import type { LocalStore } from "@/features/offline/lib/guest/api";

/**
 * Small per-device records for the lightweight games (Minesweeper, Gomoku, Dots and Boxes): one JSON value per game in
 * localStorage, read after mount. Anything that does not pass `validate` is ignored, so edited or old data cannot crash a page.
 * These games are not uploaded to an account.
 */
const keyOf = (store: LocalStore, name: string): string => `${store.key}:${name}:stats`;

export function loadStats<T>(store: LocalStore, name: string, fallback: T, validate: (raw: unknown) => T | null): T {
  try {
    const raw = localStorage.getItem(keyOf(store, name));
    if (raw === null) return fallback;
    return validate(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveStats<T>(store: LocalStore, name: string, value: T): void {
  try {
    localStorage.setItem(keyOf(store, name), JSON.stringify(value));
  } catch {
    // Full or blocked storage: the record is lost, the game is not.
  }
}

export const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1_000_000_000;

/**
 * A game in progress, kept beside the records (`<store>:<name>:saved`) so "Save & exit" (or closing the tab) can pick
 * it up again from the setup screen. Like the records, anything that fails `validate` is treated as no saved game.
 */
const savedKeyOf = (store: LocalStore, name: string): string => `${store.key}:${name}:saved`;

export function loadSavedGame<T>(store: LocalStore, name: string, validate: (raw: unknown) => T | null): T | null {
  try {
    const raw = localStorage.getItem(savedKeyOf(store, name));
    return raw === null ? null : validate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGame<T>(store: LocalStore, name: string, value: T): void {
  try {
    localStorage.setItem(savedKeyOf(store, name), JSON.stringify(value));
  } catch {
    // Full or blocked storage: the game simply cannot be resumed later.
  }
}

export function clearSavedGame(store: LocalStore, name: string): void {
  try {
    localStorage.removeItem(savedKeyOf(store, name));
  } catch {
    // Nothing to clear.
  }
}
