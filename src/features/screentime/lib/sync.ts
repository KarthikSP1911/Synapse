import { userStorageKey } from "@/features/offline/lib/guest/storage";
import { markTimeSent, pendingTimeCount, pendingTimeRecords } from "./storage";

/**
 * Uploads a signed-in user's screen time from this device, in the spirit of the game history sync
 * (`features/games/shared/lib/history/sync.ts`): records are saved here first and marked once the server confirms
 * them. A record that grew after it was sent is sent again; the server keeps the larger copy.
 */

const REQUEST_TIMEOUT_MS = 20_000;
/** Matches `MAX_UPLOAD_RECORDS` on the server. */
const BATCH = 200;

export type ScreenTimeSyncResult = { ok: true; uploaded: number } | { ok: false; reason: "signed-out" | "network" | "server"; uploaded: number };

export const pendingCountFor = (userId: number): number => pendingTimeCount(userStorageKey(userId));

export async function syncScreenTime(userId: number, fetcher: typeof fetch = (...args) => fetch(...args)): Promise<ScreenTimeSyncResult> {
  const key = userStorageKey(userId);
  let uploaded = 0;
  try {
    const waiting = pendingTimeRecords(key).map(({ clientId, activity, hourStart, activeMs, startedAt, endedAt }) => ({ clientId, activity, hourStart, activeMs, startedAt, endedAt }));
    for (let i = 0; i < waiting.length; i += BATCH) {
      const batch = waiting.slice(i, i + BATCH);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetcher("/api/sync/screen-time", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ records: batch }),
          signal: controller.signal,
          cache: "no-store",
          credentials: "same-origin",
        });
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 401) return { ok: false, reason: "signed-out", uploaded };
      if (!res.ok) return { ok: false, reason: "server", uploaded };
      const body: { synced?: { clientId: string; hourStart: number; activeMs: number }[]; rejected?: { clientId: string | null; hourStart: number | null }[] } = await res.json().catch(() => ({}));
      // A rejected record can never be accepted: it is marked as sent in full so it is not retried forever.
      const rejected = (body.rejected ?? []).flatMap((r) => {
        const match = batch.find((b) => b.clientId === r.clientId && b.hourStart === r.hourStart);
        return match ? [match] : [];
      });
      markTimeSent(key, [...(body.synced ?? []), ...rejected]);
      uploaded += body.synced?.length ?? 0;
    }
    return { ok: true, uploaded };
  } catch {
    // Offline, timed out or aborted: what was not confirmed stays pending and is sent next time.
    return { ok: false, reason: "network", uploaded };
  }
}
