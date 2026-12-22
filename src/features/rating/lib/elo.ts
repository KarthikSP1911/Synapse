/**
 * Elo-style rating for solo play. There is no opponent, so each finished session is scored against a
 * stand-in whose strength depends on how hard the session was: a hard session is a stronger "opponent".
 */

export const INITIAL_RATING = 1000;
export const MIN_RATING = 100;
const K = 32;

/** What one finished session says about the player. Both values are between 0 and 1. */
export interface RatingResult {
  /** How well it went: 1 is perfect, 0 is a total miss. */
  performance: number;
  /** How hard it was: 0 is the easiest setting, 1 the hardest. */
  difficulty: number;
  /** A real opponent's rating (a duel), used instead of the stand-in that `difficulty` stands for. */
  opponent?: number;
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** The rating of the stand-in opponent: 800 for the easiest session to 1,400 for the hardest. */
export const opponentRating = (difficulty: number): number => 800 + 600 * clamp01(difficulty);

/** The score (0 to 1) a player of this rating is expected to get against the stand-in. */
export const expectedScore = (rating: number, difficulty: number): number => 1 / (1 + 10 ** ((opponentRating(difficulty) - rating) / 400));

export function updateRating(rating: number, { performance, difficulty, opponent }: RatingResult): number {
  const expected = opponent !== undefined && Number.isFinite(opponent) ? 1 / (1 + 10 ** ((opponent - rating) / 400)) : expectedScore(rating, difficulty);
  const next = rating + K * (clamp01(performance) - expected);
  return Math.max(MIN_RATING, Math.round(next));
}
