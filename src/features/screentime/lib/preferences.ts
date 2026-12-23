/**
 * Break reminders, an app-wide preference kept on this device next to the other app switches
 * (`src/lib/app-preferences.ts`). Off until the player turns them on in Settings.
 */

export const BREAK_INTERVALS = [15, 20, 30, 45, 60] as const;
export type BreakInterval = (typeof BREAK_INTERVALS)[number];

export interface BreakReminder {
  on: boolean;
  minutes: BreakInterval;
}

export const DEFAULT_BREAK_REMINDER: BreakReminder = { on: false, minutes: 30 };

const KEY = "mathz:break-reminder";
const EVENT = "mathz:break-reminder-change";

const isInterval = (v: unknown): v is BreakInterval => BREAK_INTERVALS.includes(v as BreakInterval);

export function parseBreakReminder(raw: unknown): BreakReminder {
  if (!raw || typeof raw !== "object") return DEFAULT_BREAK_REMINDER;
  const { on, minutes } = raw as { on?: unknown; minutes?: unknown };
  return { on: on === true, minutes: isInterval(minutes) ? minutes : DEFAULT_BREAK_REMINDER.minutes };
}

/** The last stored text and what it parsed to: `useSyncExternalStore` needs the same object back until the value changes. */
let cached: { raw: string | null; value: BreakReminder } | null = null;

export function loadBreakReminder(): BreakReminder {
  try {
    const raw = localStorage.getItem(KEY);
    if (cached?.raw !== raw) cached = { raw, value: parseBreakReminder(JSON.parse(raw ?? "null")) };
    return cached.value;
  } catch {
    return DEFAULT_BREAK_REMINDER;
  }
}

export function saveBreakReminder(value: BreakReminder): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Remembering the choice is a convenience only.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** For `useSyncExternalStore`. */
export function subscribeBreakReminder(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The interval in ms, or null when reminders are off. */
export function breakIntervalMs(): number | null {
  const reminder = loadBreakReminder();
  return reminder.on ? reminder.minutes * 60_000 : null;
}
