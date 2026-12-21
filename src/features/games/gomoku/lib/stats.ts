import type { LocalStore } from "@/features/offline/lib/guest/api";
import { isCount, loadStats, saveStats } from "@/features/games/shared/lib/simple-stats";
import { DIFFICULTIES, type Difficulty } from "./engine";

export interface Record3 {
  won: number;
  drawn: number;
  lost: number;
  /** Fewest moves of the player's own in a win, or null before the first win. */
  fewestMoves: number | null;
}
export type Stats = Record<Difficulty, Record3>;
export type Outcome = "won" | "drawn" | "lost";

const NAME = "gomoku";
export const emptyStats = (): Stats => ({
  easy: { won: 0, drawn: 0, lost: 0, fewestMoves: null },
  medium: { won: 0, drawn: 0, lost: 0, fewestMoves: null },
  hard: { won: 0, drawn: 0, lost: 0, fewestMoves: null },
});

function validate(raw: unknown): Stats | null {
  if (typeof raw !== "object" || raw === null) return null;
  const out = emptyStats();
  for (const d of DIFFICULTIES) {
    const v = (raw as Record<string, unknown>)[d] as Partial<Record3> | undefined;
    if (!v || !isCount(v.won) || !isCount(v.drawn) || !isCount(v.lost)) return null;
    if (v.fewestMoves !== null && !isCount(v.fewestMoves)) return null;
    out[d] = { won: v.won, drawn: v.drawn, lost: v.lost, fewestMoves: v.fewestMoves ?? null };
  }
  return out;
}

export const loadGomokuStats = (store: LocalStore): Stats => loadStats(store, NAME, emptyStats(), validate);

export function recordGame(store: LocalStore, difficulty: Difficulty, outcome: Outcome, playerMoves: number): Stats {
  const stats = loadGomokuStats(store);
  const s = stats[difficulty];
  stats[difficulty] = {
    ...s,
    [outcome]: s[outcome] + 1,
    fewestMoves: outcome === "won" && (s.fewestMoves === null || playerMoves < s.fewestMoves) ? playerMoves : s.fewestMoves,
  };
  saveStats(store, NAME, stats);
  return stats;
}
