import { levelFor, nextQuestion, questionCost, type Level, type Question, type Rng } from "./questions";

/**
 * A Sprint Duel match as pure functions of (state, time): answer as many questions as you can before the clock runs out. A right
 * answer moves on by itself; a wrong one is cleared and counted, and the question stays. The screen keeps the state, calls these
 * and draws the result, so every rule here can be tested without a browser.
 */

export const COUNTDOWN_MS = 3000;
export const MATCH_SECONDS = [60, 120, 180] as const;
export type MatchSeconds = (typeof MATCH_SECONDS)[number];

export type Phase = "countdown" | "playing" | "over";

export interface AnswerRecord {
  question: Question;
  /** How long it took, from the question appearing to the right answer (or the skip). */
  ms: number;
  /** Wrong answers typed before it. */
  wrong: number;
  skipped: boolean;
}

export interface Event {
  id: number;
  kind: "go" | "correct" | "wrong" | "skip" | "over";
}

export interface SprintState {
  phase: Phase;
  seconds: MatchSeconds;
  rating: number;
  level: Level;
  /** When the countdown began. */
  startedAt: number;
  /** When the first question appeared; the clock runs from here. */
  matchAt: number | null;
  question: Question;
  questionAt: number;
  wrongNow: number;
  records: AnswerRecord[];
  event: Event | null;
}

const bump = (s: SprintState, kind: Event["kind"]): Event => ({ id: (s.event?.id ?? 0) + 1, kind });

export function createSprint(seconds: MatchSeconds, rating: number, now: number, rng: Rng): SprintState {
  const level = levelFor(rating);
  return { phase: "countdown", seconds, rating, level, startedAt: now, matchAt: null, question: nextQuestion(level, rng), questionAt: now, wrongNow: 0, records: [], event: null };
}

export const timeLeftMs = (s: SprintState, now: number): number => (s.matchAt === null ? s.seconds * 1000 : Math.max(0, s.seconds * 1000 - (now - s.matchAt)));

export const score = (records: readonly AnswerRecord[]): number => records.filter((r) => !r.skipped).length;

/** Moves the clock: the countdown ends, or time runs out. */
export function tick(s: SprintState, now: number): SprintState {
  if (s.phase === "countdown") {
    if (now - s.startedAt < COUNTDOWN_MS) return s;
    return { ...s, phase: "playing", matchAt: now, questionAt: now, event: bump(s, "go") };
  }
  if (s.phase === "playing" && timeLeftMs(s, now) === 0) return { ...s, phase: "over", event: bump(s, "over") };
  return s;
}

function advance(s: SprintState, now: number, rng: Rng, skipped: boolean): SprintState {
  const record: AnswerRecord = { question: s.question, ms: now - s.questionAt, wrong: s.wrongNow, skipped };
  return { ...s, records: [...s.records, record], question: nextQuestion(s.level, rng, s.question), questionAt: now, wrongNow: 0, event: bump(s, skipped ? "skip" : "correct") };
}

/** What typing does to the answer box: "correct" moves on, "wrong" clears it, "typing" waits for more digits. */
export type Check = "correct" | "wrong" | "typing";

/**
 * Checks the answer as it is typed: right as soon as it matches, wrong once it has as many digits as the answer (more digits can
 * never make it right). `submitted` (Enter) judges a shorter answer too.
 */
export function check(question: Question, text: string, submitted = false): Check {
  if (!/^\d+$/.test(text)) return "typing";
  if (Number(text) === question.answer) return "correct";
  const full = text.replace(/^0+(?=\d)/, "").length >= String(question.answer).length;
  return full || submitted ? "wrong" : "typing";
}

/** The player's typed answer, checked as above. Ignored outside play and once time is up. */
export function answer(s: SprintState, text: string, now: number, rng: Rng, submitted = false): { state: SprintState; result: Check } {
  if (s.phase !== "playing" || timeLeftMs(s, now) === 0) return { state: s, result: "typing" };
  const result = check(s.question, text, submitted);
  if (result === "correct") return { state: advance(s, now, rng, false), result };
  if (result === "wrong") return { state: { ...s, wrongNow: s.wrongNow + 1, event: bump(s, "wrong") }, result };
  return { state: s, result };
}

/** Gives up on the question in play: no point, and the time it took is gone. */
export function skip(s: SprintState, now: number, rng: Rng): SprintState {
  if (s.phase !== "playing" || timeLeftMs(s, now) === 0) return s;
  return advance(s, now, rng, true);
}

/** How a player's speed scales with rating: 1 at 1000, faster above, slower below. Gentle, because the levels already make the questions harder as the rating climbs. */
export const tempo = (rating: number): number => 10 ** ((1000 - rating) / 3000);

/**
 * The score expected of a player of this rating on these questions in the match time: the questions they would get through,
 * at the model's pace for that rating. Questions not reached are taken to be like the ones that were.
 */
export function expectedScore(rating: number, seconds: number, questions: readonly Question[]): number {
  const pace = tempo(rating);
  const costs = questions.map((q) => questionCost(q) * pace);
  if (costs.length === 0) return 0;
  let left = seconds;
  let count = 0;
  for (const c of costs) {
    if (left < c) return count + left / c;
    left -= c;
    count += 1;
  }
  const average = costs.reduce((a, b) => a + b, 0) / costs.length;
  return count + left / average;
}

/**
 * The match as a rating result between 0 and 1, where 0.5 is exactly the expected score: 1.5 times the expectation or better is
 * full marks, half of it or worse is none. Each wrong answer takes off half a point and each skip a quarter, so guessing never pays.
 */
export function performance(records: readonly AnswerRecord[], expected: number): number {
  const wrong = records.reduce((n, r) => n + r.wrong, 0);
  const skips = records.filter((r) => r.skipped).length;
  const effective = score(records) - 0.5 * wrong - 0.25 * skips;
  if (expected <= 0) return 0.5;
  return Math.min(1, Math.max(0, 0.5 + (effective - expected) / expected));
}
