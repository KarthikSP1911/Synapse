import { activityColor, activityLabel, NEUTRAL_COLOR, type ActivityId } from "./activities";
import type { TimeRecord, Totals } from "./types";
import { addDays, daysInMonth, localDay, localHour, mondayIndex, monthStartOf, shiftMonth, weekStartOf } from "./zone";

/**
 * Everything the Screen time page shows, worked out from hour records. Pure, so guests (records on the device) and
 * accounts (records from the server plus the device's unsent ones) go through exactly the same arithmetic.
 */

export type Period = "day" | "week" | "month" | "year";
export const PERIODS: readonly Period[] = ["day", "week", "month", "year"];

/** Activities shown on their own in the chart; the rest are stacked as "Other". */
export const TOP_SERIES = 5;
export const OTHER_SERIES = "other";
/** 11 PM to 5 AM. */
export const isLateHour = (hour: number): boolean => hour >= 23 || hour < 5;

export interface Range {
  /** First and last day, inclusive. */
  start: string;
  end: string;
}

export function rangeOf(period: Period, anchor: string): Range {
  if (period === "day") return { start: anchor, end: anchor };
  if (period === "week") {
    const start = weekStartOf(anchor);
    return { start, end: addDays(start, 6) };
  }
  if (period === "year") return { start: `${anchor.slice(0, 4)}-01-01`, end: `${anchor.slice(0, 4)}-12-31` };
  const start = monthStartOf(anchor);
  return { start, end: addDays(start, daysInMonth(start) - 1) };
}

/** A day in the period before or after the one `anchor` is in. */
export function shiftAnchor(period: Period, anchor: string, delta: number): string {
  if (period === "day") return addDays(anchor, delta);
  if (period === "week") return addDays(weekStartOf(anchor), 7 * delta);
  if (period === "year") return `${String(Number(anchor.slice(0, 4)) + delta).padStart(4, "0")}-01-01`;
  return shiftMonth(anchor, delta);
}

/** Inclusive count of days from `a` to `b` (0 when b is before a). */
function daysBetween(a: string, b: string): number {
  if (b < a) return 0;
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;
}

export interface Series {
  id: string;
  label: string;
  color: string;
}

export interface Bucket {
  key: string;
  /** Short axis label: "6a", "Mon", "14", "Jan". */
  label: string;
  /** Longer label for the tooltip. */
  title: string;
  total: number;
  /** ms per series id. */
  values: Record<string, number>;
}

export interface BreakdownRow {
  activity: ActivityId;
  label: string;
  color: string;
  ms: number;
  /** 0..1 of the period total. */
  share: number;
}

export interface Patterns {
  /** [weekday Monday=0][hour] ms, for weeks, months and years. */
  heatmap: number[][] | null;
  sessions: number;
  longestMs: number;
  lateNightMs: number;
  /** The hour of the day with the most time, or null with none. */
  peakHour: number | null;
}

export interface Summary {
  range: Range;
  total: number;
  tiles: {
    today: number;
    week: number;
    month: number;
    year: number;
    allTime: number;
    /** Per day over the days of the period that have passed (since tracking began). */
    dailyAverage: number;
    /** The change in daily average from the previous period, as a fraction (0.2 = +20%), or null when there is nothing to compare. */
    change: number | null;
  };
  chart: {
    buckets: Bucket[];
    series: Series[];
    /** The average bar (per day, or per month in a year) over the passed, tracked part of the period; null for a day. */
    average: number | null;
  };
  breakdown: BreakdownRow[];
  patterns: Patterns;
}

export interface SummaryInput {
  records: readonly TimeRecord[];
  allTime: Totals;
  period: Period;
  anchor: string;
  today: string;
  timeZone: string;
  /** The day tracking began, so days before it do not drag the average down. */
  sinceDay: string | null;
}

interface Located {
  record: TimeRecord;
  day: string;
  hour: number;
}

const sumTotals = (totals: Totals): number => Object.values(totals).reduce<number>((s, ms) => s + (ms ?? 0), 0);

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const monthYearFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const hourLabel = (hour: number): string => `${hour % 12 === 0 ? 12 : hour % 12}${hour < 12 ? "a" : "p"}`;
export const hourRangeLabel = (hour: number): string => {
  const name = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h % 24 < 12 ? "AM" : "PM"}`;
  return `${name(hour)}–${name(hour + 1)}`;
};

/** Average per day over the passed, tracked days of a range. */
function dailyAverage(total: number, range: Range, today: string, sinceDay: string | null): { average: number; days: number } {
  const from = sinceDay && sinceDay > range.start ? sinceDay : range.start;
  const to = today < range.end ? today : range.end;
  const days = daysBetween(from, to);
  return { average: days > 0 ? total / days : 0, days };
}

/** "2026-12-23" → months since year 0, to count whole months between two days. */
const monthNumber = (day: string): number => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;

/** Average per month over the passed, tracked months of a range. */
function monthlyAverage(total: number, range: Range, today: string, sinceDay: string | null): number {
  const from = sinceDay && sinceDay > range.start ? sinceDay : range.start;
  const to = today < range.end ? today : range.end;
  const months = to < from ? 0 : monthNumber(to) - monthNumber(from) + 1;
  return months > 0 ? total / months : 0;
}

export function summarize({ records, allTime, period, anchor, today, timeZone, sinceDay }: SummaryInput): Summary {
  const located: Located[] = records.map((record) => ({ record, day: localDay(record.hourStart, timeZone), hour: localHour(record.hourStart, timeZone) }));
  const sumIn = (range: Range) => located.reduce((s, l) => (l.day >= range.start && l.day <= range.end ? s + l.record.activeMs : s), 0);

  const range = rangeOf(period, anchor);
  const inRange = located.filter((l) => l.day >= range.start && l.day <= range.end);
  const total = inRange.reduce((s, l) => s + l.record.activeMs, 0);

  // Tiles
  const previous = rangeOf(period, shiftAnchor(period, anchor, -1));
  const now = dailyAverage(total, range, today, sinceDay);
  const before = dailyAverage(sumIn(previous), previous, today, sinceDay);
  const change = before.days > 0 && before.average > 0 && now.days > 0 ? now.average / before.average - 1 : null;

  // Breakdown and series
  const byActivity = new Map<ActivityId, number>();
  for (const l of inRange) byActivity.set(l.record.activity, (byActivity.get(l.record.activity) ?? 0) + l.record.activeMs);
  const breakdown: BreakdownRow[] = [...byActivity]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([activity, ms]) => ({ activity, label: activityLabel(activity), color: activityColor(activity), ms, share: total > 0 ? ms / total : 0 }));
  const top = breakdown.slice(0, breakdown.length > TOP_SERIES + 1 ? TOP_SERIES : TOP_SERIES + 1);
  const shown = new Set<string>(top.map((r) => r.activity));
  const series: Series[] = top.map((r) => ({ id: r.activity, label: r.label, color: r.color }));
  if (breakdown.length > top.length) series.push({ id: OTHER_SERIES, label: "Other", color: NEUTRAL_COLOR });
  const seriesOf = (activity: ActivityId) => (shown.has(activity) ? activity : OTHER_SERIES);

  // Chart buckets
  const buckets: Bucket[] =
    period === "day"
      ? Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: hourLabel(h), title: hourRangeLabel(h), total: 0, values: {} }))
      : period === "year"
        ? Array.from({ length: 12 }, (_, m) => {
            const first = `${range.start.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
            return { key: first.slice(0, 7), label: monthFormat.format(asDate(first)), title: monthYearFormat.format(asDate(first)), total: 0, values: {} };
          })
        : Array.from({ length: daysBetween(range.start, range.end) }, (_, i) => {
            const day = addDays(range.start, i);
            return { key: day, label: period === "week" ? weekdayFormat.format(asDate(day)) : String(Number(day.slice(8))), title: dayFormat.format(asDate(day)), total: 0, values: {} };
          });
  const bucketIndex = (l: Located) => (period === "day" ? l.hour : period === "year" ? Number(l.day.slice(5, 7)) - 1 : daysBetween(range.start, l.day) - 1);
  for (const l of inRange) {
    const bucket = buckets[bucketIndex(l)];
    if (!bucket) continue;
    const id = seriesOf(l.record.activity);
    bucket.values[id] = (bucket.values[id] ?? 0) + l.record.activeMs;
    bucket.total += l.record.activeMs;
  }

  // Patterns
  const heatmap = period === "day" ? null : Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const byHour = new Array<number>(24).fill(0);
  const sessions = new Map<string, number>();
  let lateNightMs = 0;
  for (const l of inRange) {
    if (heatmap) heatmap[mondayIndex(l.day)][l.hour] += l.record.activeMs;
    byHour[l.hour] += l.record.activeMs;
    if (isLateHour(l.hour)) lateNightMs += l.record.activeMs;
    sessions.set(l.record.clientId, (sessions.get(l.record.clientId) ?? 0) + l.record.activeMs);
  }
  const peak = Math.max(...byHour);

  const week = rangeOf("week", today);
  const month = rangeOf("month", today);
  const year = rangeOf("year", today);
  return {
    range,
    total,
    tiles: {
      today: sumIn({ start: today, end: today }),
      week: sumIn(week),
      month: sumIn(month),
      year: sumIn(year),
      allTime: sumTotals(allTime),
      dailyAverage: now.average,
      change,
    },
    chart: { buckets, series, average: period === "day" ? null : period === "year" ? monthlyAverage(total, range, today, sinceDay) : now.average },
    breakdown,
    patterns: {
      heatmap,
      sessions: sessions.size,
      longestMs: Math.max(0, ...sessions.values()),
      lateNightMs,
      peakHour: peak > 0 ? byHour.indexOf(peak) : null,
    },
  };
}

/** "1 h 5 min", "12 min", "45 s", "0 min". */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (ms > 0 && totalMinutes === 0) return `${Math.max(1, Math.round(ms / 1000))} s`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** How many days the trend chart covers, ending today. */
export const TREND_DAYS = 30;

export interface TrendPoint {
  day: string;
  /** "14", or "Dec 1" on the first of a month. */
  label: string;
  title: string;
  total: number;
}

/**
 * Total time on each of the last `days` days, ending `today`, and the average over the ones since tracking began
 * (days before it would only drag the average down).
 */
export function dailyTrend(records: readonly TimeRecord[], today: string, timeZone: string, sinceDay: string | null, days = TREND_DAYS): { points: TrendPoint[]; average: number } {
  const start = addDays(today, -(days - 1));
  const totals = new Map<string, number>();
  for (const r of records) {
    const day = localDay(r.hourStart, timeZone);
    if (day >= start && day <= today) totals.set(day, (totals.get(day) ?? 0) + r.activeMs);
  }
  const monthDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const points = Array.from({ length: days }, (_, i): TrendPoint => {
    const day = addDays(start, i);
    return { day, label: day.endsWith("-01") || i === 0 ? monthDay.format(asDate(day)) : String(Number(day.slice(8))), title: dayFormat.format(asDate(day)), total: totals.get(day) ?? 0 };
  });
  const counted = points.filter((p) => !sinceDay || p.day >= sinceDay);
  const average = counted.length > 0 ? counted.reduce((s, p) => s + p.total, 0) / counted.length : 0;
  return { points, average };
}

/** "1h 5m", "12m", "42s": for tight spaces. */
export function formatDurationShort(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (ms > 0 && totalMinutes === 0) return `${Math.max(1, Math.round(ms / 1000))}s`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * The days to load so every figure of the page is complete: the viewed period and the one before it, and around today
 * this week, month and year and the trend. One range when they touch, otherwise two, so looking at an old period
 * never asks for the years in between.
 */
export function neededRanges(period: Period, anchor: string, today: string): Range[] {
  const viewed = rangeOf(period, anchor);
  const previous = rangeOf(period, shiftAnchor(period, anchor, -1));
  const current = [rangeOf("week", today), rangeOf("month", today), rangeOf("year", today), { start: addDays(today, -(TREND_DAYS - 1)), end: today }];
  const near: Range = { start: current.map((r) => r.start).sort()[0], end: current.map((r) => r.end).sort()[current.length - 1] };
  const shown: Range = { start: previous.start, end: viewed.end };
  if (shown.end < addDays(near.start, -1) || shown.start > addDays(near.end, 1)) return [shown, near].sort((a, b) => a.start.localeCompare(b.start));
  return [{ start: shown.start < near.start ? shown.start : near.start, end: shown.end > near.end ? shown.end : near.end }];
}

/** Totals per activity of a list of records. */
export function totalsOf(records: readonly TimeRecord[]): Totals {
  const totals: Totals = {};
  for (const r of records) totals[r.activity] = (totals[r.activity] ?? 0) + r.activeMs;
  return totals;
}

export function addTotals(a: Totals, b: Totals): Totals {
  const out: Totals = { ...a };
  for (const [k, v] of Object.entries(b) as [ActivityId, number][]) out[k] = (out[k] ?? 0) + v;
  return out;
}
