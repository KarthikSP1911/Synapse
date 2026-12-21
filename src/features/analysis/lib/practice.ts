import { exerciseLabel } from "@/features/skills/lib/meta";
import type { Skill } from "@/features/skills/lib/types";
import { analyse, type Analysis, type AnalysisItem } from "./analysis";
import { computeCutoffs } from "./grades";

/** The fields of a practice attempt the analysis needs; both database rows and local-store attempts fit. */
export interface PracticeAttemptLike {
  exerciseType: string;
  prompt: string;
  correctAnswerText: string;
  userAnswerText: string | null;
  outcome: string;
  hinted: boolean;
  responseTimeMs: number;
}

const OUTCOMES = ["correct", "incorrect", "skipped", "timed_out"] as const;

/** `attempts` in the order they were answered; `pastCorrectMs` are the player's earlier correct times on this skill. */
export function analysePractice(
  skill: Skill,
  attempts: readonly PracticeAttemptLike[],
  pastCorrectMs: readonly number[],
  /** Earlier mean correct time per exercise type (the raw `exerciseType` keys). */
  usualMsByType: Readonly<Record<string, number>> = {}
): Analysis {
  const items: AnalysisItem[] = attempts.map((a) => ({
    label: a.prompt,
    yourAnswer: a.userAnswerText,
    correctAnswer: a.correctAnswerText,
    outcome: (OUTCOMES as readonly string[]).includes(a.outcome) ? (a.outcome as AnalysisItem["outcome"]) : "incorrect",
    timeMs: a.responseTimeMs,
    hinted: a.hinted,
    group: exerciseLabel(skill, a.exerciseType),
  }));
  const usual: Record<string, number> = {};
  for (const [type, ms] of Object.entries(usualMsByType)) usual[exerciseLabel(skill, type)] = ms;
  return analyse(items, computeCutoffs(pastCorrectMs, skill), usual);
}

/** Mean correct time per exercise type, from earlier attempts that are not part of the current session. */
export function usualByType(past: readonly { exerciseType: string; responseTimeMs: number }[]): Record<string, number> {
  const sums = new Map<string, { total: number; n: number }>();
  for (const a of past) {
    const s = sums.get(a.exerciseType) ?? { total: 0, n: 0 };
    sums.set(a.exerciseType, { total: s.total + a.responseTimeMs, n: s.n + 1 });
  }
  return Object.fromEntries([...sums].map(([type, s]) => [type, s.total / s.n]));
}
