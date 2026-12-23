import type { LocalStore } from "@/features/offline/lib/guest/api";
import { isActivityId } from "./activities";
import { mergeRecord, parseTimeRecord } from "./records";
import { recordKey, type TimeRecord, type Totals } from "./types";

/**
 * Screen time kept on this device, next to the viewer's other data (`<store key>:screen-time`).
 *
 *  - A guest's stays here for good: the last `GUEST_KEEP_DAYS` record by record, anything older folded into a total per
 *    activity, so the all-time figure stays right while the stored data stays small.
 *  - A signed-in user's is the offline copy of the account: records wait here until the server has them (`sentMs`),
 *    and the last `USER_KEEP_DAYS` are kept so the page still has something to show without a connection.
 *
 * Records are stored as short arrays to keep localStorage small: an active player adds a few dozen a day.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Two years: enough to set this year against the last. */
export const GUEST_KEEP_DAYS = 800;
export const USER_KEEP_DAYS = 35;
/** A hard cap on stored records, far above normal use, so a fault can never fill the storage quota. */
const MAX_RECORDS = 20_000;

/** A stored record; `sentMs` is the active time the server has confirmed (signed-in stores only). */
export type StoredRecord = TimeRecord & { sentMs?: number };

export interface DeviceScreenTime {
  /** When tracking began on this device (epoch ms), or null before anything was counted. */
  since: number | null;
  records: StoredRecord[];
  /** Guests only: time from records too old to keep one by one. */
  archive: Totals;
}

type Row = [string, string, number, number, number, number, number?];

export const screenTimeKey = (storeKey: string): string => `${storeKey}:screen-time`;

const empty = (): DeviceScreenTime => ({ since: null, records: [], archive: {} });

/** A strictly validated copy of stored data. Damaged entries are dropped; a damaged whole reads as empty. */
export function parseDeviceScreenTime(raw: unknown): DeviceScreenTime {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return empty();
  const { since, records, archive } = raw as { since?: unknown; records?: unknown; archive?: unknown };
  const out = empty();
  if (typeof since === "number" && Number.isSafeInteger(since) && since > 0) out.since = since;
  if (Array.isArray(records)) {
    for (const row of records) {
      if (!Array.isArray(row)) continue;
      const [clientId, activity, hourStart, activeMs, startedAt, endedAt, sentMs] = row as unknown[];
      const parsed = parseTimeRecord({ clientId, activity, hourStart, activeMs, startedAt, endedAt });
      if (!parsed.ok) continue;
      const stored: StoredRecord = parsed.data;
      if (typeof sentMs === "number" && Number.isSafeInteger(sentMs) && sentMs > 0) stored.sentMs = Math.min(sentMs, stored.activeMs);
      out.records.push(stored);
    }
  }
  if (archive && typeof archive === "object" && !Array.isArray(archive)) {
    for (const [activity, ms] of Object.entries(archive)) {
      if (isActivityId(activity) && typeof ms === "number" && Number.isSafeInteger(ms) && ms > 0) out.archive[activity] = ms;
    }
  }
  return out;
}

function serialize(data: DeviceScreenTime): string {
  const rows = data.records.map((r): Row => {
    const row: Row = [r.clientId, r.activity, r.hourStart, r.activeMs, r.startedAt, r.endedAt];
    if (r.sentMs !== undefined) row.push(r.sentMs);
    return row;
  });
  return JSON.stringify({ v: 1, since: data.since, records: rows, archive: data.archive });
}

export function loadDeviceScreenTime(storeKey: string): DeviceScreenTime {
  try {
    return parseDeviceScreenTime(JSON.parse(localStorage.getItem(screenTimeKey(storeKey)) ?? "null"));
  } catch {
    // Storage unavailable or corrupt: start empty.
    return empty();
  }
}

function write(storeKey: string, data: DeviceScreenTime): boolean {
  try {
    localStorage.setItem(screenTimeKey(storeKey), serialize(data));
    return true;
  } catch {
    return false;
  }
}

export const isPending = (r: StoredRecord): boolean => (r.sentMs ?? 0) < r.activeMs;

/** Drops or folds what is too old to keep. Pure, for tests. */
export function trimDeviceScreenTime(data: DeviceScreenTime, syncable: boolean, now: number): DeviceScreenTime {
  const cutoff = now - (syncable ? USER_KEEP_DAYS : GUEST_KEEP_DAYS) * DAY_MS;
  const archive: Totals = { ...data.archive };
  let records = data.records.filter((r) => {
    if (r.hourStart >= cutoff) return true;
    if (syncable) return isPending(r);
    archive[r.activity] = (archive[r.activity] ?? 0) + r.activeMs;
    return false;
  });
  if (records.length > MAX_RECORDS) {
    const sorted = [...records].sort((a, b) => a.hourStart - b.hourStart);
    for (const r of sorted.slice(0, records.length - MAX_RECORDS)) if (!syncable) archive[r.activity] = (archive[r.activity] ?? 0) + r.activeMs;
    records = sorted.slice(-MAX_RECORDS);
  }
  return { since: data.since, records, archive: syncable ? {} : archive };
}

/** Adds counted records to the stored ones (pure): a record already there keeps the larger copy and its `sentMs`. */
export function mergeIntoDevice(data: DeviceScreenTime, incoming: readonly TimeRecord[]): DeviceScreenTime {
  if (incoming.length === 0) return data;
  const byKey = new Map(data.records.map((r) => [recordKey(r), r]));
  let since = data.since;
  for (const record of incoming) {
    const key = recordKey(record);
    const existing = byKey.get(key);
    byKey.set(key, existing ? { ...mergeRecord(existing, record), ...(existing.sentMs !== undefined ? { sentMs: existing.sentMs } : {}) } : { ...record });
    since = since === null ? record.startedAt : Math.min(since, record.startedAt);
  }
  return { since, records: [...byKey.values()], archive: data.archive };
}

/** Saves records the tracker counted. Returns false if storage refused. */
export function saveTimeRecords(store: LocalStore, incoming: readonly TimeRecord[], now: number = Date.now()): boolean {
  if (incoming.length === 0) return true;
  const data = mergeIntoDevice(loadDeviceScreenTime(store.key), incoming);
  return write(store.key, trimDeviceScreenTime(data, store.syncable, now));
}

/** Signed-in stores: the records the server does not have in full yet. */
export const pendingTimeRecords = (storeKey: string): StoredRecord[] => loadDeviceScreenTime(storeKey).records.filter(isPending);

export const pendingTimeCount = (storeKey: string): number => pendingTimeRecords(storeKey).length;

/** Notes the active time the server confirmed for each record. A record that grew since then stays pending. */
export function markTimeSent(storeKey: string, sent: readonly Pick<TimeRecord, "clientId" | "hourStart" | "activeMs">[]): void {
  if (sent.length === 0) return;
  const data = loadDeviceScreenTime(storeKey);
  const confirmed = new Map(sent.map((s) => [recordKey(s), s.activeMs]));
  for (const record of data.records) {
    const ms = confirmed.get(recordKey(record));
    if (ms !== undefined) record.sentMs = Math.min(record.activeMs, Math.max(record.sentMs ?? 0, ms));
  }
  write(storeKey, data);
}
