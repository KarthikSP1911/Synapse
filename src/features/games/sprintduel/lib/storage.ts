import { MATCH_SECONDS, type AnswerRecord, type MatchSeconds } from "./engine";
import { KINDS, type Kind } from "./questions";

/** The chosen match length and the record of matches, kept on this device. The rating lives with the other ratings (`features/rating`). */

const SETUP_KEY = "mathz:sprintduel:setup";
const STATS_KEY = "mathz:sprintduel:stats";
const TIMES_KEY = "mathz:sprintduel:times";
/** How many past right answers are kept for the analysis. */
const MAX_TIMES = 500;

export const isMatchSeconds = (v: unknown): v is MatchSeconds => MATCH_SECONDS.includes(v as MatchSeconds);

export function loadSeconds(): MatchSeconds {
  try {
    const raw = JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null") as { seconds?: unknown } | null;
    if (raw && isMatchSeconds(raw.seconds)) return raw.seconds;
  } catch {
    // Storage unavailable or corrupt: the default.
  }
  return 60;
}

export function saveSeconds(seconds: MatchSeconds): void {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify({ seconds }));
  } catch {
    // Remembering the length is a convenience only.
  }
}

export interface SprintStats {
  played: number;
  /** Best score for each match length, in seconds. */
  best: Partial<Record<MatchSeconds, number>>;
}

export const emptyStats = (): SprintStats => ({ played: 0, best: {} });

const count = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

export function parseStats(raw: unknown): SprintStats {
  const stats = emptyStats();
  if (!raw || typeof raw !== "object") return stats;
  const r = raw as Record<string, unknown>;
  stats.played = count(r.played) ?? 0;
  const best = (r.best && typeof r.best === "object" ? r.best : {}) as Record<string, unknown>;
  for (const s of MATCH_SECONDS) {
    const v = count(best[s]);
    if (v !== null) stats.best[s] = v;
  }
  return stats;
}

export function loadStats(): SprintStats {
  try {
    return parseStats(JSON.parse(localStorage.getItem(STATS_KEY) ?? "null"));
  } catch {
    return emptyStats();
  }
}

/** Adds a finished match to the record; says whether it beat the best for its length (the first match does not count as one). */
export function recordMatch(seconds: MatchSeconds, points: number): { stats: SprintStats; newBest: boolean } {
  const stats = loadStats();
  const previous = stats.best[seconds];
  const newBest = previous !== undefined && points > previous;
  stats.played += 1;
  stats.best[seconds] = Math.max(previous ?? 0, points);
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Not kept.
  }
  return { stats, newBest };
}

/** One right answer from an earlier match: its kind and how long it took. */
export interface PastTime {
  kind: Kind;
  ms: number;
}

export function parseTimes(raw: unknown): PastTime[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (t): t is PastTime =>
      !!t && typeof t === "object" && KINDS.includes((t as PastTime).kind) && typeof (t as PastTime).ms === "number" && Number.isFinite((t as PastTime).ms) && (t as PastTime).ms > 0
  );
}

export function loadTimes(): PastTime[] {
  try {
    return parseTimes(JSON.parse(localStorage.getItem(TIMES_KEY) ?? "null"));
  } catch {
    return [];
  }
}

/** Adds a match's right answers to the kept times, newest last, dropping the oldest past `MAX_TIMES`. */
export function recordTimes(records: readonly AnswerRecord[]): void {
  const added = records.filter((r) => !r.skipped).map((r) => ({ kind: r.question.kind, ms: r.ms }));
  try {
    localStorage.setItem(TIMES_KEY, JSON.stringify([...loadTimes(), ...added].slice(-MAX_TIMES)));
  } catch {
    // Not kept: the next analysis uses the default speeds.
  }
}
