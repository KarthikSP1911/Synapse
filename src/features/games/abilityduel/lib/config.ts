/**
 * Ability Duel settings. A duel is a race against a computer opponent: both of you get the same number-theory question and
 * the first correct answer wins the round. Everything about the questions, the opponent and how the match ends is a setting.
 */

export const ABILITIES = ["gcd", "lcm", "factor", "mod"] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_LABEL: Record<Ability, string> = { gcd: "GCD", lcm: "LCM", factor: "Prime factors", mod: "Remainder" };
export const ABILITY_HINT: Record<Ability, string> = {
  gcd: "The greatest common divisor: the biggest number that divides all of them.",
  lcm: "The least common multiple: the smallest number that all of them divide.",
  factor: "Break a number into primes, like 360 = 2×2×2×3×3×5.",
  mod: "The remainder after dividing, like 96 % 6 = 0.",
};

/** Race: first to a score. Rounds: a fixed number of questions. Timed: as many as fit in the clock. */
export const FORMATS = ["race", "rounds", "timed"] as const;
export type Format = (typeof FORMATS)[number];

/** What a wrong answer does: lock you out for a few seconds (the opponent may still answer), or hand the round to the opponent. */
export const WRONG_RULES = ["lockout", "forfeit"] as const;
export type WrongRule = (typeof WRONG_RULES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard", "custom"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface DuelConfig {
  difficulty: Difficulty;
  abilities: Ability[];
  /** Smallest and largest number a question may use. */
  minValue: number;
  maxValue: number;
  /** Numbers in a GCD or LCM question. */
  operands: 2 | 3;
  /** Numbers grow from about 40% of the range to the full range over the first ten rounds. */
  ramp: boolean;
  format: Format;
  /** Race: score needed to win. */
  target: number;
  /** Rounds: number of questions. */
  rounds: number;
  /** Timed: length of the match in seconds. */
  matchSeconds: number;
  /** Seconds before a round is dropped with no point. */
  questionSeconds: number;
  /** Seconds to wait before the first question. */
  countdown: number;
  /** A drawn match continues until someone leads. */
  suddenDeath: boolean;
  wrongRule: WrongRule;
  lockoutSeconds: number;
  /** The opponent: average seconds to answer a typical question, and how often it is right. */
  botSeconds: number;
  botAccuracy: number;
}

export const LIMITS = {
  minValue: { min: 2, max: 500 },
  maxValue: { min: 10, max: 9999 },
  target: { min: 1, max: 20 },
  rounds: { min: 3, max: 50 },
  matchSeconds: { min: 30, max: 600, step: 30 },
  questionSeconds: { min: 5, max: 120, step: 5 },
  countdown: { min: 0, max: 10 },
  lockoutSeconds: { min: 0, max: 10 },
  botSeconds: { min: 2, max: 30, step: 1 },
  botAccuracy: { min: 40, max: 100, step: 5 },
} as const;

/** The smallest gap between the lowest and highest number, so there is always something to choose from. */
export const MIN_SPAN = 8;

type Preset = Pick<DuelConfig, "minValue" | "maxValue" | "operands" | "questionSeconds" | "botSeconds" | "botAccuracy" | "lockoutSeconds">;

const PRESETS: Record<Exclude<Difficulty, "custom">, Preset> = {
  easy: { minValue: 4, maxValue: 60, operands: 2, questionSeconds: 40, botSeconds: 14, botAccuracy: 80, lockoutSeconds: 2 },
  medium: { minValue: 10, maxValue: 150, operands: 2, questionSeconds: 30, botSeconds: 9, botAccuracy: 90, lockoutSeconds: 3 },
  hard: { minValue: 30, maxValue: 600, operands: 3, questionSeconds: 25, botSeconds: 5, botAccuracy: 97, lockoutSeconds: 4 },
};

const BASE: Omit<DuelConfig, keyof Preset> = {
  difficulty: "medium",
  abilities: ["gcd", "lcm", "factor"],
  ramp: true,
  format: "timed",
  target: 5,
  rounds: 10,
  matchSeconds: 120,
  countdown: 3,
  suddenDeath: true,
  wrongRule: "lockout",
};

/** A configuration for a difficulty, keeping the choices that are not part of one. "Custom" starts from the medium values. */
export function configFor(difficulty: Difficulty, keep: Partial<DuelConfig> = {}): DuelConfig {
  const preset = PRESETS[difficulty === "custom" ? "medium" : difficulty];
  return { ...BASE, ...keep, ...preset, difficulty };
}

export const defaultConfig = (): DuelConfig => configFor("medium");

const PRESET_KEYS = Object.keys(PRESETS.easy) as (keyof Preset)[];

/** The difficulty a configuration amounts to: a preset's name when it matches one exactly, otherwise "custom". */
export function difficultyOf(config: DuelConfig): Difficulty {
  for (const level of ["easy", "medium", "hard"] as const) {
    if (PRESET_KEYS.every((k) => config[k] === PRESETS[level][k])) return level;
  }
  return "custom";
}

const inRange = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const onGrid = (v: unknown, { min, max, step }: { min: number; max: number; step: number }): v is number => inRange(v, min, max) && ((v as number) - min) % step === 0;

export type ParsedConfig = { ok: true; config: DuelConfig } | { ok: false; error: string };

/** Strictly checks an untrusted configuration (from storage) and returns a clean copy. */
export function parseConfig(raw: unknown): ParsedConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Settings must be an object." };
  const r = raw as Record<string, unknown>;
  if (!DIFFICULTIES.includes(r.difficulty as Difficulty)) return { ok: false, error: "Unknown difficulty." };
  if (!Array.isArray(r.abilities) || r.abilities.length === 0 || !r.abilities.every((a) => ABILITIES.includes(a as Ability)) || new Set(r.abilities).size !== r.abilities.length) {
    return { ok: false, error: "Pick at least one ability." };
  }
  if (!inRange(r.minValue, LIMITS.minValue.min, LIMITS.minValue.max) || !inRange(r.maxValue, LIMITS.maxValue.min, LIMITS.maxValue.max) || r.maxValue - r.minValue < MIN_SPAN) {
    return { ok: false, error: "Number range is out of bounds." };
  }
  if (r.operands !== 2 && r.operands !== 3) return { ok: false, error: "Operands must be 2 or 3." };
  if (typeof r.ramp !== "boolean" || typeof r.suddenDeath !== "boolean") return { ok: false, error: "Ramp and sudden death must be on or off." };
  if (!FORMATS.includes(r.format as Format)) return { ok: false, error: "Unknown format." };
  if (!inRange(r.target, LIMITS.target.min, LIMITS.target.max)) return { ok: false, error: "Target is out of range." };
  if (!inRange(r.rounds, LIMITS.rounds.min, LIMITS.rounds.max)) return { ok: false, error: "Rounds are out of range." };
  if (!onGrid(r.matchSeconds, LIMITS.matchSeconds)) return { ok: false, error: "Match length is out of range." };
  if (!onGrid(r.questionSeconds, LIMITS.questionSeconds)) return { ok: false, error: "Question time is out of range." };
  if (!inRange(r.countdown, LIMITS.countdown.min, LIMITS.countdown.max)) return { ok: false, error: "Countdown is out of range." };
  if (!WRONG_RULES.includes(r.wrongRule as WrongRule)) return { ok: false, error: "Unknown wrong-answer rule." };
  if (!inRange(r.lockoutSeconds, LIMITS.lockoutSeconds.min, LIMITS.lockoutSeconds.max)) return { ok: false, error: "Lockout is out of range." };
  if (!onGrid(r.botSeconds, LIMITS.botSeconds)) return { ok: false, error: "Opponent speed is out of range." };
  if (!onGrid(r.botAccuracy, LIMITS.botAccuracy)) return { ok: false, error: "Opponent accuracy is out of range." };
  return {
    ok: true,
    config: {
      difficulty: r.difficulty as Difficulty,
      abilities: ABILITIES.filter((a) => (r.abilities as string[]).includes(a)),
      minValue: r.minValue,
      maxValue: r.maxValue,
      operands: r.operands,
      ramp: r.ramp,
      format: r.format as Format,
      target: r.target,
      rounds: r.rounds,
      matchSeconds: r.matchSeconds,
      questionSeconds: r.questionSeconds,
      countdown: r.countdown,
      suddenDeath: r.suddenDeath,
      wrongRule: r.wrongRule as WrongRule,
      lockoutSeconds: r.lockoutSeconds,
      botSeconds: r.botSeconds,
      botAccuracy: r.botAccuracy,
    },
  };
}

const FORMAT_TEXT: Record<Format, (c: DuelConfig) => string> = {
  race: (c) => `first to ${c.target}`,
  rounds: (c) => `${c.rounds} rounds`,
  timed: (c) => `${c.matchSeconds / 60 >= 1 && c.matchSeconds % 60 === 0 ? `${c.matchSeconds / 60} min` : `${c.matchSeconds} s`} match`,
};

/** The settings in one plain sentence for the setup screen. */
export function summarizeConfig(c: DuelConfig): string {
  const abilities = c.abilities.map((a) => ABILITY_LABEL[a]).join(" + ");
  const parts = [abilities, `numbers ${c.minValue}–${c.maxValue}`, FORMAT_TEXT[c.format](c), `${c.questionSeconds} s per question`, `opponent ${c.botSeconds} s, ${c.botAccuracy}% right`];
  return parts.join(", ");
}
