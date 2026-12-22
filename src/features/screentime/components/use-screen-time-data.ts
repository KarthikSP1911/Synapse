"use client";

import { useEffect, useState } from "react";
import { useLocalStore, useViewerInfo } from "@/features/auth/components/viewer-provider";
import { parseTimeRecord, mergeRecord } from "@/features/screentime/lib/records";
import { flushScreenTime, onScreenTimeSaved } from "@/features/screentime/lib/runtime";
import { loadDeviceScreenTime, type DeviceScreenTime } from "@/features/screentime/lib/storage";
import { addTotals, totalsOf, type Range } from "@/features/screentime/lib/summary";
import { recordKey, type TimeRecord, type Totals } from "@/features/screentime/lib/types";
import { isActivityId } from "@/features/screentime/lib/activities";
import { addDays, dayStart } from "@/features/screentime/lib/zone";

export type DataSource = "device" | "account" | "device-offline";

export interface ScreenTimeData {
  records: TimeRecord[];
  allTime: Totals;
  since: number | null;
  source: DataSource;
  /** An account's records for a new range are still on their way; what is shown is the previous range's. */
  loading: boolean;
}

interface Remote {
  key: string;
  records: TimeRecord[];
  allTime: Totals;
  since: number | null;
}

function parseRemote(body: unknown, key: string): Remote | null {
  if (!body || typeof body !== "object") return null;
  const { records, allTime, since } = body as { records?: unknown; allTime?: unknown; since?: unknown };
  if (!Array.isArray(records)) return null;
  const totals: Totals = {};
  if (allTime && typeof allTime === "object") {
    for (const [activity, ms] of Object.entries(allTime)) if (isActivityId(activity) && typeof ms === "number" && ms > 0) totals[activity] = ms;
  }
  return {
    key,
    records: records.flatMap((raw) => {
      const parsed = parseTimeRecord(raw);
      return parsed.ok ? [parsed.data] : [];
    }),
    allTime: totals,
    since: typeof since === "number" && since > 0 ? since : null,
  };
}

/** Server records plus this device's copies: the same record keeps its larger copy. */
function mergeRecords(server: readonly TimeRecord[], device: readonly TimeRecord[]): TimeRecord[] {
  const byKey = new Map(server.map((r) => [recordKey(r), r]));
  for (const r of device) {
    const key = recordKey(r);
    const existing = byKey.get(key);
    byKey.set(key, existing ? mergeRecord(existing, r) : r);
  }
  return [...byKey.values()];
}

const minSince = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.min(a, b));

/**
 * The records the Screen time page needs for `range` (local days in `timeZone`). A guest's come from this device. An
 * account's come from the server, with what this device has not uploaded yet added on top; without a connection the
 * device's own recent copy is shown instead. Updates as the open page keeps counting.
 */
export function useScreenTimeData(range: Range, timeZone: string): ScreenTimeData | null {
  const viewer = useViewerInfo();
  const store = useLocalStore();
  const [device, setDevice] = useState<DeviceScreenTime | null>(null);
  const [remote, setRemote] = useState<Remote | "failed" | null>(null);
  const userId = viewer.kind === "user" ? viewer.userId : null;

  // This device's records, read now and again after each save.
  useEffect(() => {
    if (!store) return;
    const read = () => setDevice(loadDeviceScreenTime(store.key));
    const timer = setTimeout(() => {
      flushScreenTime();
      read();
    }, 0);
    const off = onScreenTimeSaved(read);
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [store]);

  const from = dayStart(range.start, timeZone);
  const to = dayStart(addDays(range.end, 1), timeZone);
  const key = `${userId}:${from}:${to}`;

  useEffect(() => {
    if (userId === null) return;
    const controller = new AbortController();
    fetch(`/api/screen-time?from=${from}&to=${to}`, { signal: controller.signal, cache: "no-store", credentials: "same-origin" })
      .then(async (res) => {
        const parsed = res.ok ? parseRemote(await res.json(), key) : null;
        setRemote(parsed ?? "failed");
      })
      .catch(() => {
        if (!controller.signal.aborted) setRemote("failed");
      });
    return () => controller.abort();
  }, [userId, from, to, key]);

  if (!store || !device) return null;

  if (userId === null) {
    return { records: device.records, allTime: addTotals(device.archive, totalsOf(device.records)), since: device.since, source: "device", loading: false };
  }

  if (remote === "failed") {
    return { records: device.records, allTime: totalsOf(device.records), since: device.since, source: "device-offline", loading: false };
  }
  // Keep showing the previous range while the next one loads, so the page does not flash empty.
  if (remote === null) return null;

  // What the server has not been told yet adds to its all-time totals.
  const unsent: TimeRecord[] = device.records.flatMap((r) => (r.activeMs > (r.sentMs ?? 0) ? [{ ...r, activeMs: r.activeMs - (r.sentMs ?? 0) }] : []));
  return {
    records: mergeRecords(remote.records, device.records),
    allTime: addTotals(remote.allTime, totalsOf(unsent)),
    since: minSince(remote.since, device.since),
    source: "account",
    loading: remote.key !== key,
  };
}
