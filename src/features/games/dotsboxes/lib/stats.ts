import type { LocalStore } from "@/features/offline/lib/guest/api";
import { isCount, loadStats, saveStats } from "@/features/games/shared/lib/simple-stats";
import { DIFFICULTIES, type Difficulty } from "./engine";

export interface Record3 {
  won: number;
  drawn: number;
  lost: number;
  /** Biggest win in boxes, or 0 before the first win. */
  bestMargin: number;
}
export type Stats = Record<Difficulty, Record3>;
export type Outcome = "won" | "drawn" | "lost";

const NAME = "dotsboxes";
const blank = (): Record3 => ({ won: 0, drawn: 0, lost: 0, bestMargin: 0 });
export const emptyStats = (): Stats => ({ easy: blank(), medium: blank(), hard: blank() });

function validate(raw: unknown): Stats | null {
  if (typeof raw !== "object" || raw === null) return null;
  const out = emptyStats();
  for (const d of DIFFICULTIES) {
    const v = (raw as Record<string, unknown>)[d] as Partial<Record3> | undefined;
    if (!v || !isCount(v.won) || !isCount(v.drawn) || !isCount(v.lost) || !isCount(v.bestMargin)) return null;
    out[d] = { won: v.won, drawn: v.drawn, lost: v.lost, bestMargin: v.bestMargin };
  }
  return out;
}

export const loadDotsStats = (store: LocalStore): Stats => loadStats(store, NAME, emptyStats(), validate);

export function recordGame(store: LocalStore, difficulty: Difficulty, outcome: Outcome, margin: number): Stats {
  const stats = loadDotsStats(store);
  const s = stats[difficulty];
  stats[difficulty] = { ...s, [outcome]: s[outcome] + 1, bestMargin: outcome === "won" ? Math.max(s.bestMargin, margin) : s.bestMargin };
  saveStats(store, NAME, stats);
  return stats;
}
