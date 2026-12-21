import type { Ability, DuelConfig } from "./config";
import { isCorrect, nextQuestion, type Question, type Rng } from "./questions";

/**
 * The whole duel as pure functions of (state, time): `tick` moves the clock, `submit` takes a typed answer. The screen only
 * keeps the state, calls these, and draws the result, so every rule here can be tested without a browser.
 */

export const REVEAL_MS = 1600;

export type Winner = "player" | "bot" | "none";
export type Phase = "countdown" | "question" | "reveal" | "over";
export type MatchResult = "player" | "bot" | "draw";

/** The opponent's plan for one question: when it answers and whether it gets it right. */
export interface BotPlan {
  atMs: number;
  correct: boolean;
}

export interface RoundRecord {
  question: Question;
  winner: Winner;
  /** How long the winner took (the player's time when nobody won). */
  ms: number;
  /** Wrong answers the player typed this round. */
  wrong: number;
}

export interface Event {
  id: number;
  kind: "correct" | "wrong" | "bot" | "bot-miss" | "timeout" | "go";
}

export interface DuelState {
  phase: Phase;
  round: number;
  question: Question;
  bot: BotPlan;
  /** When the current phase began. */
  phaseAt: number;
  /** When the first question appeared; the timed clock runs from here. */
  matchAt: number | null;
  player: number;
  botScore: number;
  /** The opponent answered wrongly and is out for this round. */
  botOut: boolean;
  lockedUntil: number;
  wrongThisRound: number;
  resolved: number;
  /** A drawn match is being played on until someone leads. */
  overtime: boolean;
  records: RoundRecord[];
  result: MatchResult | null;
  event: Event | null;
}

/** How long a typical question takes the opponent compared with its base speed: longer numbers and harder abilities take longer. */
const ABILITY_WEIGHT: Record<Ability, number> = { gcd: 1, lcm: 1.25, factor: 1.4, mod: 0.8 };

export function planBot(config: Pick<DuelConfig, "botSeconds" | "botAccuracy">, question: Question, rng: Rng): BotPlan {
  const size = Math.max(0.6, Math.log10(Math.max(...question.operands, 10)) / 2);
  const spread = 0.6 + 0.8 * rng();
  return {
    atMs: Math.round(config.botSeconds * 1000 * ABILITY_WEIGHT[question.ability] * size * spread),
    correct: rng() * 100 < config.botAccuracy,
  };
}

export function createMatch(config: DuelConfig, now: number, rng: Rng): DuelState {
  const question = nextQuestion(config, 1, rng);
  const skip = config.countdown === 0;
  return {
    phase: skip ? "question" : "countdown",
    round: 1,
    question,
    bot: planBot(config, question, rng),
    phaseAt: now,
    matchAt: skip ? now : null,
    player: 0,
    botScore: 0,
    botOut: false,
    lockedUntil: 0,
    wrongThisRound: 0,
    resolved: 0,
    overtime: false,
    records: [],
    result: null,
    event: skip ? { id: 1, kind: "go" } : null,
  };
}

const bump = (s: DuelState, kind: Event["kind"]): Event => ({ id: (s.event?.id ?? 0) + 1, kind });

/** Whether the match is decided, given the scores and (for a timed match) whether the clock has run out. */
export function decide(config: DuelConfig, s: Pick<DuelState, "player" | "botScore" | "resolved" | "overtime">, timeUp: boolean): MatchResult | null {
  const { player: p, botScore: b } = s;
  if (config.format === "race") {
    if (p >= config.target) return "player";
    if (b >= config.target) return "bot";
    return null;
  }
  const finished = s.overtime || (config.format === "rounds" ? s.resolved >= config.rounds : timeUp);
  if (!finished) return null;
  if (p !== b) return p > b ? "player" : "bot";
  return config.suddenDeath ? null : "draw";
}

export const timeLeftMs = (config: DuelConfig, s: DuelState, now: number): number | null =>
  config.format === "timed" && s.matchAt !== null ? Math.max(0, config.matchSeconds * 1000 - (now - s.matchAt)) : null;

export const questionLeftMs = (config: DuelConfig, s: DuelState, now: number): number => Math.max(0, config.questionSeconds * 1000 - (now - s.phaseAt));

function startRound(config: DuelConfig, s: DuelState, now: number, rng: Rng): DuelState {
  const round = s.round + 1;
  const question = nextQuestion(config, round, rng);
  return { ...s, phase: "question", round, question, bot: planBot(config, question, rng), phaseAt: now, botOut: false, lockedUntil: 0, wrongThisRound: 0 };
}

/** Ends a round: records it, scores it, and either shows the answer or (when the match is decided) goes straight to the result. */
function resolve(s: DuelState, winner: Winner, ms: number, now: number, event: Event): DuelState {
  const record: RoundRecord = { question: s.question, winner, ms, wrong: s.wrongThisRound };
  return {
    ...s,
    phase: "reveal",
    phaseAt: now,
    player: s.player + (winner === "player" ? 1 : 0),
    botScore: s.botScore + (winner === "bot" ? 1 : 0),
    resolved: s.resolved + 1,
    records: [...s.records, record],
    event,
  };
}

/** Moves the clock: the countdown ends, the opponent answers, a question runs out, the reveal passes, or the match bell rings. */
export function tick(config: DuelConfig, s: DuelState, now: number, rng: Rng): DuelState {
  if (s.phase === "over") return s;

  if (s.phase === "countdown") {
    if (now - s.phaseAt < config.countdown * 1000) return s;
    return { ...s, phase: "question", phaseAt: now, matchAt: now, event: bump(s, "go") };
  }

  if (s.phase === "reveal") {
    if (now - s.phaseAt < REVEAL_MS) return s;
    const timeUp = (timeLeftMs(config, s, now) ?? 1) === 0;
    const verdict = decide(config, s, timeUp);
    if (verdict) return { ...s, phase: "over", result: verdict, phaseAt: now };
    const overtime = s.overtime || (timeUp && config.format === "timed") || (config.format === "rounds" && s.resolved >= config.rounds);
    return startRound(config, { ...s, overtime }, now, rng);
  }

  // A question is open.
  const left = timeLeftMs(config, s, now);
  if (left === 0 && !s.overtime) {
    const verdict = decide(config, s, true);
    if (verdict) return { ...s, phase: "over", result: verdict, phaseAt: now };
    // Tied at the bell with sudden death on: the question in play decides it.
    return { ...s, overtime: true };
  }
  const elapsed = now - s.phaseAt;
  if (!s.botOut && elapsed >= s.bot.atMs) {
    if (s.bot.correct) return resolve(s, "bot", s.bot.atMs, now, bump(s, "bot"));
    return { ...s, botOut: true, event: bump(s, "bot-miss") };
  }
  if (elapsed >= config.questionSeconds * 1000) return resolve(s, "none", elapsed, now, bump(s, "timeout"));
  return s;
}

/** The player sends a typed answer. Ignored outside an open question and while locked out. */
export function submit(config: DuelConfig, s: DuelState, text: string, now: number): DuelState {
  if (s.phase !== "question" || now < s.lockedUntil || text.trim() === "") return s;
  const ms = now - s.phaseAt;
  if (isCorrect(s.question, text)) {
    // The opponent may have answered in the same instant the player did: the earlier time wins, and the player wins a tie.
    if (!s.botOut && s.bot.correct && s.bot.atMs < ms) return resolve(s, "bot", s.bot.atMs, now, bump(s, "bot"));
    return resolve(s, "player", ms, now, bump(s, "correct"));
  }
  const wrong = { ...s, wrongThisRound: s.wrongThisRound + 1 };
  if (config.wrongRule === "forfeit") return resolve(wrong, "bot", ms, now, bump(s, "wrong"));
  return { ...wrong, lockedUntil: now + config.lockoutSeconds * 1000, event: bump(s, "wrong") };
}
