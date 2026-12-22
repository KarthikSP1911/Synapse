import { CLIENT_ID, FUTURE_SLACK_MS, isEpoch, isObject, type Parsed } from "@/lib/records";
import { isActivityId } from "./activities";
import type { TimeRecord } from "./types";
import { HOUR_MS } from "./zone";

/** Slack for clocks and rounding when checking that a record's time fits inside its hour. */
const FIT_SLACK_MS = 2000;
/** Hours start on a quarter hour in every time zone (UTC+5:45 is the oddest). */
const QUARTER_MS = 15 * 60 * 1000;

/**
 * Strictly validates one record, from an upload or from this device's storage. `now` (for uploads) also rejects a
 * record that ends in the future. A record's time must fit in its hour and inside the session.
 */
export function parseTimeRecord(raw: unknown, now?: number): Parsed<TimeRecord> {
  if (!isObject(raw)) return { ok: false, clientId: null, reason: "Record must be an object." };
  const { clientId, activity, hourStart, activeMs, startedAt, endedAt } = raw;
  if (typeof clientId !== "string" || !CLIENT_ID.test(clientId)) return { ok: false, clientId: null, reason: "Invalid clientId." };
  const fail = (reason: string): Parsed<TimeRecord> => ({ ok: false, clientId, reason });
  if (!isActivityId(activity)) return fail("Unknown activity.");
  if (!isEpoch(hourStart) || hourStart % QUARTER_MS !== 0) return fail("Invalid hour.");
  if (!isEpoch(startedAt) || !isEpoch(endedAt)) return fail("Invalid times.");
  if (typeof activeMs !== "number" || !Number.isSafeInteger(activeMs) || activeMs <= 0 || activeMs > HOUR_MS) return fail("Invalid active time.");
  if (endedAt < hourStart || endedAt > hourStart + HOUR_MS || startedAt > endedAt) return fail("Times outside the hour.");
  if (activeMs > endedAt - Math.max(hourStart, startedAt) + FIT_SLACK_MS) return fail("More active time than the hour holds.");
  if (now !== undefined && endedAt > now + FUTURE_SLACK_MS) return fail("The record ends in the future.");
  return { ok: true, data: { clientId, activity, hourStart, activeMs, startedAt, endedAt } };
}

/** Same hour of the same session: keeps the larger copy. */
export function mergeRecord(a: TimeRecord, b: TimeRecord): TimeRecord {
  return {
    ...a,
    activeMs: Math.max(a.activeMs, b.activeMs),
    startedAt: Math.min(a.startedAt, b.startedAt),
    endedAt: Math.max(a.endedAt, b.endedAt),
  };
}
