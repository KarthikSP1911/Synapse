import { sql } from "drizzle-orm";
import type { Run } from "@/features/rewards/server/wallet";
import { isActivityId } from "@/features/screentime/lib/activities";
import type { TimeRecord, Totals } from "@/features/screentime/lib/types";

/**
 * The account's screen time in the database. Written for `Run`, so the same SQL runs on the app's database
 * (`dbRun`) and on the in-process Postgres of the tests.
 */

/** The most records one upload carries; the device sends more in batches. */
export const MAX_UPLOAD_RECORDS = 200;
/** The widest range one read may ask for, in days: a year and the one before it, with room for the week around them. */
export const MAX_RANGE_DAYS = 800;
export const MAX_RANGE_MS = MAX_RANGE_DAYS * 24 * 60 * 60 * 1000;
/** A safety cap on the rows one read returns. */
const MAX_ROWS = 40_000;

const ts = (ms: number) => sql`(to_timestamp(${ms}::float8 / 1000) AT TIME ZONE 'UTC')`;
const epoch = (column: string) => sql.raw(`FLOOR(EXTRACT(EPOCH FROM ${column}) * 1000)::bigint`);

/**
 * Stores validated records. A record the account already has keeps the larger active time and the wider span, so a
 * repeated or older upload can never shrink it.
 */
export async function upsertTimeRecords(run: Run, userId: number, records: readonly TimeRecord[]): Promise<void> {
  if (records.length === 0) return;
  const rows = records.map(
    (r) => sql`(${userId}::int, ${r.clientId}::varchar, ${r.activity}::varchar, ${ts(r.hourStart)}, ${r.activeMs}::int, ${ts(r.startedAt)}, ${ts(r.endedAt)})`
  );
  await run(sql`
    INSERT INTO screen_time (user_id, client_id, activity, hour_start, active_ms, started_at, ended_at)
    VALUES ${sql.join(rows, sql`, `)}
    ON CONFLICT (user_id, client_id, hour_start) DO UPDATE SET
      active_ms = GREATEST(screen_time.active_ms, EXCLUDED.active_ms),
      started_at = LEAST(screen_time.started_at, EXCLUDED.started_at),
      ended_at = GREATEST(screen_time.ended_at, EXCLUDED.ended_at),
      updated_at = now()
  `);
}

const num = (v: unknown): number => Number(v);

/** The account's records whose hour begins in [from, to). */
export async function loadTimeRecords(run: Run, userId: number, from: number, to: number): Promise<TimeRecord[]> {
  const rows = await run(sql`
    SELECT client_id, activity, ${epoch("hour_start")} AS hour_start, active_ms, ${epoch("started_at")} AS started_at, ${epoch("ended_at")} AS ended_at
    FROM screen_time
    WHERE user_id = ${userId}::int AND hour_start >= ${ts(from)} AND hour_start < ${ts(to)}
    ORDER BY hour_start
    LIMIT ${sql.raw(String(MAX_ROWS))}
  `);
  return rows.flatMap((r) => {
    const activity = r.activity;
    if (!isActivityId(activity)) return [];
    return [{ clientId: String(r.client_id), activity, hourStart: num(r.hour_start), activeMs: num(r.active_ms), startedAt: num(r.started_at), endedAt: num(r.ended_at) }];
  });
}

/** All-time total per activity, and when the account's tracking began (epoch ms, or null). */
export async function loadTimeTotals(run: Run, userId: number): Promise<{ totals: Totals; since: number | null }> {
  const rows = await run(sql`
    SELECT activity, SUM(active_ms)::bigint AS ms, ${epoch("MIN(started_at)")} AS since
    FROM screen_time
    WHERE user_id = ${userId}::int
    GROUP BY activity
  `);
  const totals: Totals = {};
  let since: number | null = null;
  for (const r of rows) {
    if (!isActivityId(r.activity)) continue;
    totals[r.activity] = num(r.ms);
    const s = num(r.since);
    if (Number.isFinite(s) && s > 0) since = since === null ? s : Math.min(since, s);
  }
  return { totals, since };
}
