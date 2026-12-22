import { addDays, dayKey, weekday } from "@/features/progress/lib/activity";

/**
 * Clock arithmetic in a named time zone, without a date library. Screen time is kept per local clock hour, so a day,
 * an hour of the day and a weekday always mean what the player's own clock said.
 */

export const HOUR_MS = 60 * 60 * 1000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    formatters.set(timeZone, f);
  }
  return f;
}

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsOf(at: number, timeZone: string): Parts {
  const out: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(new Date(at))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  // Some engines print midnight as hour 24 even with h23.
  return { year: out.year, month: out.month, day: out.day, hour: out.hour % 24, minute: out.minute, second: out.second };
}

/** The start (epoch ms) of the local clock hour `at` falls in. Works for zones whose offset is not whole hours (India, Nepal). */
export function localHourStart(at: number, timeZone: string): number {
  const { minute, second } = partsOf(at, timeZone);
  const ms = ((at % 1000) + 1000) % 1000;
  return at - minute * 60_000 - second * 1000 - ms;
}

/** The local hour of the day (0-23) of `at`. */
export const localHour = (at: number, timeZone: string): number => partsOf(at, timeZone).hour;

/** The calendar day (`YYYY-MM-DD`) of `at`. */
export const localDay = (at: number, timeZone: string): string => dayKey(new Date(at), timeZone);

/** How far the local clock is ahead of UTC at `at`, in ms. */
function offsetAt(at: number, timeZone: string): number {
  const p = partsOf(at, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - (at - (((at % 1000) + 1000) % 1000));
}

/** The instant (epoch ms) the local day `day` (`YYYY-MM-DD`) begins. */
export function dayStart(day: string, timeZone: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d);
  let guess = wall - offsetAt(wall, timeZone);
  // A second pass settles days whose offset differs from the one at UTC midnight (daylight-saving changes).
  guess = wall - offsetAt(guess, timeZone);
  return guess;
}

/** 0 = Monday ... 6 = Sunday: weeks here start on Monday. */
export const mondayIndex = (day: string): number => (weekday(day) + 6) % 7;

/** The Monday of the week `day` is in. */
export const weekStartOf = (day: string): string => addDays(day, -mondayIndex(day));

/** The first day of the month `day` is in. */
export const monthStartOf = (day: string): string => `${day.slice(0, 8)}01`;

/** The number of days in the month `day` is in. */
export function daysInMonth(day: string): number {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The first day of the month before or after the one `day` is in (`delta` months away). */
export function shiftMonth(day: string, delta: number): string {
  const [y, m] = day.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
}

export { addDays };
