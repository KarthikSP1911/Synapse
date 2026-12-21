import { GRADES, gradeOf, type Cutoffs, type Grade } from "./grades";

/** One answered question or round, whichever game it came from. */
export interface AnalysisItem {
  label: string;
  yourAnswer: string | null;
  correctAnswer: string;
  outcome: "correct" | "incorrect" | "skipped" | "timed_out";
  /** Time to answer, in ms. */
  timeMs: number;
  /** Time the item took on the clock, in ms (answer time plus anything shown before it). Defaults to `timeMs`. */
  spanMs?: number;
  hinted?: boolean;
  /** Grouping for the statistics tab, e.g. an exercise type label. */
  group?: string;
}

export interface GradedItem extends AnalysisItem {
  grade: Grade | null;
}

export interface TimelinePoint {
  /** Seconds since the session began. */
  t: number;
  /** Correct answers so far. */
  score: number;
}

export interface GroupStats {
  group: string;
  attempted: number;
  correct: number;
  /** Mean time over every question of the group. */
  averageMs: number;
  /** Mean time over the correct ones; null when none were correct. */
  correctMs: number | null;
  /** The player's usual mean time for correct answers of this group in earlier sessions, when known. */
  usualMs: number | null;
}

/** How a run went: where in the session the correct answers came. */
export type RunShape = "Fast starter" | "Steady pace" | "Late surge";

/** Needs at least this many correct answers to say anything about the shape. */
export const MIN_FOR_SHAPE = 4;

export function runShape(timeline: readonly TimelinePoint[], totalSeconds: number, correct: number): RunShape | null {
  if (correct < MIN_FOR_SHAPE || totalSeconds <= 0) return null;
  const half = totalSeconds / 2;
  const first = timeline.filter((p, i) => i > 0 && p.t <= half && p.score > timeline[i - 1].score).length;
  const share = first / correct;
  if (share >= 0.6) return "Fast starter";
  if (share <= 0.4) return "Late surge";
  return "Steady pace";
}

export interface Analysis {
  items: GradedItem[];
  timeline: TimelinePoint[];
  totalSeconds: number;
  counts: Record<Grade, number>;
  attempted: number;
  correct: number;
  accuracy: number;
  averageCorrectMs: number;
  fastestMs: number | null;
  slowestMs: number | null;
  longestStreak: number;
  shape: RunShape | null;
  hintsUsed: number;
  groups: GroupStats[];
  cutoffs: Cutoffs;
}

/** `usualMsByGroup`: the player's earlier mean correct time per group label, for the by-type comparison. */
export function analyse(source: readonly AnalysisItem[], cutoffs: Cutoffs, usualMsByGroup: Readonly<Record<string, number>> = {}): Analysis {
  const items: GradedItem[] = source.map((item) => ({ ...item, grade: item.outcome === "correct" ? gradeOf(item.timeMs, cutoffs) : null }));

  // A staircase: the score steps up at the moment each correct answer was given.
  const timeline: TimelinePoint[] = [{ t: 0, score: 0 }];
  let elapsedMs = 0;
  let score = 0;
  let streak = 0;
  let longestStreak = 0;
  for (const item of items) {
    elapsedMs += item.spanMs ?? item.timeMs;
    if (item.outcome === "correct") {
      score += 1;
      streak += 1;
      longestStreak = Math.max(longestStreak, streak);
      timeline.push({ t: elapsedMs / 1000, score });
    } else {
      streak = 0;
    }
  }
  const totalSeconds = elapsedMs / 1000;
  if (timeline[timeline.length - 1].t < totalSeconds) timeline.push({ t: totalSeconds, score });

  const counts = Object.fromEntries(GRADES.map((g) => [g, 0])) as Record<Grade, number>;
  for (const item of items) if (item.grade) counts[item.grade] += 1;

  const correctTimes = items.filter((i) => i.outcome === "correct").map((i) => i.timeMs);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

  const byGroup = new Map<string, GradedItem[]>();
  for (const item of items) if (item.group) byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item]);
  const groups: GroupStats[] = [...byGroup].map(([group, list]) => ({
    group,
    attempted: list.length,
    correct: list.filter((i) => i.outcome === "correct").length,
    averageMs: sum(list.map((i) => i.timeMs)) / list.length,
    correctMs: ((ok) => (ok.length === 0 ? null : sum(ok) / ok.length))(list.filter((i) => i.outcome === "correct").map((i) => i.timeMs)),
    usualMs: usualMsByGroup[group] ?? null,
  }));

  return {
    items,
    timeline,
    totalSeconds,
    counts,
    attempted: items.length,
    correct: correctTimes.length,
    accuracy: items.length === 0 ? 0 : Math.floor((correctTimes.length * 100) / items.length),
    averageCorrectMs: correctTimes.length === 0 ? 0 : Math.round(sum(correctTimes) / correctTimes.length),
    fastestMs: correctTimes.length === 0 ? null : Math.min(...correctTimes),
    slowestMs: correctTimes.length === 0 ? null : Math.max(...correctTimes),
    longestStreak,
    shape: runShape(timeline, totalSeconds, correctTimes.length),
    hintsUsed: items.filter((i) => i.hinted).length,
    groups,
    cutoffs,
  };
}
