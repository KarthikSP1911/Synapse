import type { ActivityId } from "./activities";

/**
 * One session's active time within one local clock hour. A session is one visit to a game or drill screen (or a
 * stretch in the rest of the app); a session that runs past the hour has one record per hour. Everything the
 * Screen time page shows (days, hours of the day, sessions) is added up from these.
 *
 * A record only grows while its session runs, so the same record may be saved and uploaded several times: the larger
 * `activeMs` always wins.
 */
export interface TimeRecord {
  /** The session's random id. */
  clientId: string;
  activity: ActivityId;
  /** When the local clock hour began (epoch ms). */
  hourStart: number;
  /** Active time in this hour, at most one hour. */
  activeMs: number;
  /** When the session began (it may be in an earlier hour). */
  startedAt: number;
  /** The last counted instant in this hour. */
  endedAt: number;
}

export const recordKey = (r: Pick<TimeRecord, "clientId" | "hourStart">): string => `${r.clientId}|${r.hourStart}`;

/** Total active time per activity, e.g. kept for records too old to store one by one. */
export type Totals = Partial<Record<ActivityId, number>>;
