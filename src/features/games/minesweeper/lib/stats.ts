import type { LocalStore } from "@/features/offline/lib/guest/api";
import { isCount, loadStats, saveStats } from "@/features/games/shared/lib/simple-stats";
import { LEVELS, type Level } from "./engine";

export interface LevelStats {
  played: number;
  won: number;
  /** Fastest win in milliseconds, or null before the first win. */
  bestMs: number | null;
}

export type Stats = Record<Level, LevelStats>;

const NAME = "minesweeper";
export const emptyStats = (): Stats => ({ beginner: { played: 0, won: 0, bestMs: null }, intermediate: { played: 0, won: 0, bestMs: null }, expert: { played: 0, won: 0, bestMs: null } });

function validate(raw: unknown): Stats | null {
  if (typeof raw !== "object" || raw === null) return null;
  const out = emptyStats();
  for (const level of LEVELS) {
    const v = (raw as Record<string, unknown>)[level] as Partial<LevelStats> | undefined;
    if (!v || !isCount(v.played) || !isCount(v.won) || v.won > v.played) return null;
    if (v.bestMs !== null && !isCount(v.bestMs)) return null;
    out[level] = { played: v.played, won: v.won, bestMs: v.bestMs ?? null };
  }
  return out;
}

export const loadMinesweeperStats = (store: LocalStore): Stats => loadStats(store, NAME, emptyStats(), validate);

/** Records one finished game and returns the new totals and whether the time is a new best. */
export function recordResult(store: LocalStore, level: Level, won: boolean, ms: number): { stats: Stats; newBest: boolean } {
  const stats = loadMinesweeperStats(store);
  const s = stats[level];
  const newBest = won && (s.bestMs === null || ms < s.bestMs);
  stats[level] = { played: s.played + 1, won: s.won + (won ? 1 : 0), bestMs: newBest ? ms : s.bestMs };
  saveStats(store, NAME, stats);
  return { stats, newBest };
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
