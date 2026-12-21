import { ABILITIES, defaultConfig, parseConfig, type Ability, type DuelConfig } from "./config";
import type { MatchResult, RoundRecord } from "./engine";

/** The settings and the record of matches kept on this device. Nothing here is sent anywhere. */

const SETUP_KEY = "mathz:abilityduel:setup";
const STATS_KEY = "mathz:abilityduel:stats";

export function loadSetup(): DuelConfig {
  try {
    const parsed = parseConfig(JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null"));
    if (parsed.ok) return parsed.config;
  } catch {
    // Storage unavailable or corrupt: defaults.
  }
  return defaultConfig();
}

export function saveSetup(config: DuelConfig): void {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(config));
  } catch {
    // Remembering the settings is a convenience only.
  }
}

export interface AbilityStats {
  asked: number;
  won: number;
  /** Fastest winning answer, in ms; null before the first. */
  fastestMs: number | null;
}

export interface DuelStats {
  played: number;
  won: number;
  lost: number;
  drawn: number;
  streak: number;
  bestStreak: number;
  abilities: Record<Ability, AbilityStats>;
}

export const emptyStats = (): DuelStats => ({
  played: 0,
  won: 0,
  lost: 0,
  drawn: 0,
  streak: 0,
  bestStreak: 0,
  abilities: Object.fromEntries(ABILITIES.map((a) => [a, { asked: 0, won: 0, fastestMs: null }])) as Record<Ability, AbilityStats>,
});

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);

export function loadStats(): DuelStats {
  const stats = emptyStats();
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) ?? "null") as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") return stats;
    for (const key of ["played", "won", "lost", "drawn", "streak", "bestStreak"] as const) stats[key] = num(raw[key]);
    const abilities = (raw.abilities ?? {}) as Record<string, Record<string, unknown> | undefined>;
    for (const a of ABILITIES) {
      const entry = abilities[a];
      if (!entry) continue;
      stats.abilities[a] = { asked: num(entry.asked), won: num(entry.won), fastestMs: typeof entry.fastestMs === "number" && entry.fastestMs > 0 ? entry.fastestMs : null };
    }
  } catch {
    // Corrupt: start the record again.
  }
  return stats;
}

/** Adds a finished match to the record and keeps it. */
export function recordMatch(result: MatchResult, records: RoundRecord[]): DuelStats {
  const stats = loadStats();
  stats.played += 1;
  if (result === "player") {
    stats.won += 1;
    stats.streak += 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  } else {
    stats.streak = 0;
    if (result === "bot") stats.lost += 1;
    else stats.drawn += 1;
  }
  for (const r of records) {
    const entry = stats.abilities[r.question.ability];
    entry.asked += 1;
    if (r.winner === "player") {
      entry.won += 1;
      entry.fastestMs = entry.fastestMs === null ? r.ms : Math.min(entry.fastestMs, r.ms);
    }
  }
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Not kept.
  }
  return stats;
}
