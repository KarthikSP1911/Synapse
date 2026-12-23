/**
 * How long a computer opponent waits before it moves, so it feels like a person thinking rather than an instant reply.
 * Hand-picked to feel right, not measured.
 */

export type BotGame = "gomoku" | "dotsboxes";

/** The usual pause, in ms: a random time in this range. */
const BASE: Record<BotGame, readonly [number, number]> = {
  gomoku: [700, 1500],
  dotsboxes: [650, 1300],
};

/** The first few moves are played quickly, as people do with openings. */
const OPENING_MOVES = 2;
const OPENING_FACTOR = 0.6;

/** Now and then the bot stops to think a little longer. */
const HMM_CHANCE = 1 / 8;
const HMM: readonly [number, number] = [500, 1000];

/** Another line straight after closing a box: a quick sweep, like taking a chain. */
const FOLLOW_UP: readonly [number, number] = [300, 500];

const between = ([low, high]: readonly [number, number], rng: () => number) => low + (high - low) * rng();

/**
 * `moveNumber`: how many moves the bot has made so far this game (0 for its first).
 * `followUp`: the bot is moving again because its last move closed a box.
 */
export function botPauseMs(game: BotGame, { moveNumber = 0, followUp = false }: { moveNumber?: number; followUp?: boolean } = {}, rng: () => number = Math.random): number {
  if (followUp) return Math.round(between(FOLLOW_UP, rng));
  let ms = between(BASE[game], rng);
  if (moveNumber < OPENING_MOVES) return Math.round(ms * OPENING_FACTOR);
  if (rng() < HMM_CHANCE) ms += between(HMM, rng);
  return Math.round(ms);
}
