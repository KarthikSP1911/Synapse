import type { AnswerRecord } from "@/features/games/sprintduel/lib/engine";
import { KIND_LABEL, promptOf } from "@/features/games/sprintduel/lib/questions";
import type { PastTime } from "@/features/games/sprintduel/lib/storage";
import { analyse, type Analysis, type AnalysisItem } from "./analysis";
import { computeCutoffs } from "./grades";

/** `past`: the right answers of the player's earlier matches; they set the speed grades and the usual time per kind. */
export function analyseSprintDuel(records: readonly AnswerRecord[], past: readonly PastTime[]): Analysis {
  const totals = new Map<string, { total: number; n: number }>();
  for (const p of past) {
    const g = KIND_LABEL[p.kind];
    const t = totals.get(g) ?? { total: 0, n: 0 };
    totals.set(g, { total: t.total + p.ms, n: t.n + 1 });
  }
  const usual = Object.fromEntries([...totals].map(([g, t]) => [g, t.total / t.n]));
  const items: AnalysisItem[] = records.map((r) => ({
    label: promptOf(r.question),
    yourAnswer: r.skipped ? null : String(r.question.answer),
    correctAnswer: String(r.question.answer),
    outcome: r.skipped ? "skipped" : "correct",
    timeMs: r.ms,
    group: KIND_LABEL[r.question.kind],
  }));
  return analyse(items, computeCutoffs(past.map((p) => p.ms), "sprintduel"), usual);
}
