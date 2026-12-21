import type { RatingResult } from "./elo";
import type { GuestAttempt } from "@/features/offline/lib/guest/storage";
import { analyze as analyzeNback } from "@/features/games/nback/lib/analysis";
import { difficultyMultiplier } from "@/features/games/mindsprint/lib/config";
import { scoreRound as scoreMindsprintRound } from "@/features/games/mindsprint/lib/scoring";
import { scoreSession as scoreRecall } from "@/features/games/recall/lib/scoring";
import type { SessionData as MindsprintSession } from "@/features/games/mindsprint/lib/types";
import type { SessionData as RecallSession } from "@/features/games/recall/lib/types";
import type { SessionData as NbackSession } from "@/features/games/nback/lib/types";
import type { SessionData as Session2048 } from "@/features/games/game2048/lib/types";

/** How one finished session of each kind is turned into `{ performance, difficulty }` for the rating. All pure. */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const LEVELS = ["easy", "medium", "hard", "expert"] as const;
const levelOf = (difficulty: string): number => Math.max(0, LEVELS.indexOf(difficulty as (typeof LEVELS)[number])) / (LEVELS.length - 1);

/** A skill session is judged on accuracy, with a small part for speed (6 s or less per question is full marks). Too short to judge: null. */
export function skillPerformance(attempts: readonly GuestAttempt[]): RatingResult | null {
  if (attempts.length < 3) return null;
  const correct = attempts.filter((a) => a.isCorrect).length;
  const averageMs = attempts.reduce((sum, a) => sum + a.responseTimeMs, 0) / attempts.length;
  const speed = averageMs <= 0 ? 1 : clamp01(6000 / averageMs);
  const scale: Record<string, number> = { beginner: 0, intermediate: 0.5, advanced: 1 };
  const difficulty = attempts.reduce((sum, a) => sum + (scale[a.difficulty] ?? 0.5), 0) / attempts.length;
  return { performance: (correct / attempts.length) * (0.85 + 0.15 * speed), difficulty };
}

export function mindsprintPerformance(data: MindsprintSession): RatingResult | null {
  if (data.rounds.length === 0) return null;
  const correct = data.rounds.filter((r) => scoreMindsprintRound(r).correct).length;
  const multiplier = data.rounds.reduce((sum, r) => sum + difficultyMultiplier(r.config), 0) / data.rounds.length;
  // The multiplier runs from 1 (easy) to about 4 and beyond (expert).
  return { performance: correct / data.rounds.length, difficulty: clamp01((multiplier - 1) / 3) };
}

export function recallPerformance(data: RecallSession): RatingResult | null {
  if (data.rounds.length === 0) return null;
  const score = scoreRecall(data.config, data.rounds);
  const difficulty = data.config.difficulty === "easy" ? 0 : data.config.difficulty === "hard" ? 1 : 0.5;
  return { performance: (score.positionAccuracy + score.accuracy) / 200, difficulty };
}

export function nbackPerformance(data: NbackSession): RatingResult {
  const analysis = analyzeNback(data);
  return { performance: data.outcome === "gameover" ? Math.min(analysis.accuracy / 100, 0.4) : analysis.accuracy / 100, difficulty: levelOf(analysis.difficulty) };
}

/** 2048 has no difficulty setting: 20,000 points (about the 2048 tile) is a full score, and reaching 2048 always is. */
export function game2048Performance(data: Session2048): RatingResult {
  return { performance: data.reached2048 ? 1 : clamp01(data.score / 20000), difficulty: 0.5 };
}

/** Par times in minutes for a solved puzzle, easy to expert. */
export const PAR_MINUTES = {
  sudoku: [5, 10, 15, 25],
  queens: [1, 2, 4, 7],
  zip: [1, 2, 4, 7],
  patches: [1, 2, 4, 7],
} as const;

interface PuzzleSession {
  difficulty: string;
  completed: boolean;
  elapsedMs: number;
  hintsUsed: number;
}

/** A solved puzzle scores by speed against its par time (0.5 to 1), minus a tenth per hint; one given up scores 0. */
export function puzzlePerformance(game: keyof typeof PAR_MINUTES, data: PuzzleSession): RatingResult {
  const difficulty = levelOf(data.difficulty);
  if (!data.completed) return { performance: 0, difficulty };
  const par = PAR_MINUTES[game][Math.round(difficulty * (LEVELS.length - 1))] * 60_000;
  const speed = data.elapsedMs <= 0 ? 1 : clamp01(par / data.elapsedMs);
  const penalty = 0.1 * Math.min(data.hintsUsed, 3);
  return { performance: clamp01(Math.max(0.5, speed) - penalty), difficulty };
}
