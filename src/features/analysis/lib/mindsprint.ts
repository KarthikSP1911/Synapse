import { displayNumber } from "@/features/games/mindsprint/lib/arithmetic";
import { scoreRound } from "@/features/games/mindsprint/lib/scoring";
import { OPERATION_SYMBOL, type PlayedRound } from "@/features/games/mindsprint/lib/types";
import { analyse, type Analysis, type AnalysisItem } from "./analysis";
import { computeCutoffs } from "./grades";

/** "12 + 5 − 3": the numbers of a round as they flashed (applied one after another, left to right). */
const describeRound = (round: PlayedRound): string =>
  round.flashes.map((f, i) => (i === 0 || f.op === null ? f.value : `${OPERATION_SYMBOL[f.op]} ${f.value}`)).join(" ");

/** Time a round took on the clock: every number shown and the gap after it, then the time to answer. */
const roundSpanMs = (round: PlayedRound): number => round.config.flashes * (round.config.displayMs + round.config.gapMs) + round.responseMs;

const groupOf = (round: PlayedRound): string => `${scoreRound(round).level} · ${round.config.flashes} numbers`;

/** `pastRounds`: every round of the player's earlier sessions; their correct times set the cut-offs and the usual time per group. */
export function analyseMindsprint(rounds: readonly PlayedRound[], pastRounds: readonly PlayedRound[]): Analysis {
  const pastCorrect = pastRounds.filter((r) => scoreRound(r).correct);
  const totals = new Map<string, { total: number; n: number }>();
  for (const r of pastCorrect) {
    const g = groupOf(r);
    const t = totals.get(g) ?? { total: 0, n: 0 };
    totals.set(g, { total: t.total + r.responseMs, n: t.n + 1 });
  }
  const usual = Object.fromEntries([...totals].map(([g, t]) => [g, t.total / t.n]));
  const pastCorrectMs = pastCorrect.map((r) => r.responseMs);
  const items: AnalysisItem[] = rounds.map((round) => {
    const outcome = scoreRound(round);
    return {
      label: describeRound(round),
      yourAnswer: round.answer,
      correctAnswer: displayNumber(outcome.correctAnswer),
      outcome: outcome.correct ? "correct" : outcome.answered ? "incorrect" : "skipped",
      timeMs: round.responseMs,
      spanMs: roundSpanMs(round),
      group: groupOf(round),
    };
  });
  return analyse(items, computeCutoffs(pastCorrectMs, "mindsprint"), usual);
}
