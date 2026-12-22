/**
 * Sprint Duel questions: a mix of addition, subtraction, multiplication and division, with two or three numbers in a sum.
 * How big the numbers are comes from the player's rating (`levelFor`), never from a setting. Answers are always whole and
 * never negative, so the number pad needs no minus or point.
 */

/** A source of numbers in [0, 1); `Math.random` in play, a fixed sequence in tests. */
export type Rng = () => number;

export const KINDS = ["add", "sub", "mul", "div"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = { add: "Addition", sub: "Subtraction", mul: "Multiplication", div: "Division" };
export const KIND_SIGN: Record<Kind, string> = { add: "+", sub: "−", mul: "×", div: "÷" };

/** The operator before each number after the first. */
export type Op = "+" | "−" | "×" | "÷";

export interface Question {
  kind: Kind;
  operands: number[];
  ops: Op[];
  answer: number;
}

type Range = readonly [number, number];

export interface Level {
  /** 1 for the first level. */
  index: number;
  /** The lowest rating that plays this level. */
  from: number;
  /** What the level asks, in a few words. */
  summary: string;
  /** Two-number sums: the first and second number. */
  add: readonly [Range, Range];
  /** Each number of a three-number sum or mixed sum. */
  three: Range;
  /** How often a sum or difference has three numbers instead of two. */
  threeShare: number;
  /** Two-number differences: the first and second number (the second is kept below the first). */
  sub: readonly [Range, Range];
  mul: readonly [Range, Range];
  /** Division is built from a whole quotient, so it always comes out exactly. */
  div: { divisor: Range; quotient: Range };
}

/** Six levels, easiest first. A new player starts at 1000, on level 3. */
export const LEVELS: readonly Level[] = [
  { index: 1, from: 0, summary: "one-digit sums, small times tables", add: [[2, 9], [2, 9]], three: [1, 9], threeShare: 0.2, sub: [[5, 19], [2, 9]], mul: [[2, 5], [2, 9]], div: { divisor: [2, 5], quotient: [2, 9] } },
  { index: 2, from: 700, summary: "two-digit plus one-digit, times tables to 9 × 9", add: [[10, 49], [2, 9]], three: [2, 9], threeShare: 0.3, sub: [[10, 49], [2, 9]], mul: [[2, 9], [2, 9]], div: { divisor: [2, 9], quotient: [2, 9] } },
  { index: 3, from: 1000, summary: "two-digit sums, times tables to 12", add: [[10, 99], [2, 99]], three: [2, 49], threeShare: 0.35, sub: [[20, 99], [2, 49]], mul: [[2, 12], [2, 9]], div: { divisor: [2, 9], quotient: [2, 12] } },
  { index: 4, from: 1300, summary: "two-digit sums of three numbers, teens times one digit", add: [[10, 99], [10, 99]], three: [5, 99], threeShare: 0.4, sub: [[50, 199], [10, 99]], mul: [[6, 19], [3, 9]], div: { divisor: [3, 9], quotient: [6, 19] } },
  { index: 5, from: 1600, summary: "three-digit sums, two digits times one", add: [[100, 999], [10, 99]], three: [10, 99], threeShare: 0.45, sub: [[100, 999], [10, 99]], mul: [[11, 49], [3, 9]], div: { divisor: [3, 12], quotient: [11, 49] } },
  { index: 6, from: 1900, summary: "three-digit sums, two digits times two", add: [[100, 999], [100, 999]], three: [10, 199], threeShare: 0.5, sub: [[200, 999], [100, 999]], mul: [[11, 29], [11, 19]], div: { divisor: [11, 19], quotient: [6, 29] } },
];

export function levelFor(rating: number): Level {
  let level = LEVELS[0];
  for (const l of LEVELS) if (rating >= l.from) level = l;
  return level;
}

const int = (rng: Rng, [lo, hi]: Range) => lo + Math.floor(rng() * (hi - lo + 1));

/** How often each kind comes up: sums a little more than the rest. */
const WEIGHTS: Record<Kind, number> = { add: 0.3, sub: 0.25, mul: 0.225, div: 0.225 };

function pickKind(rng: Rng): Kind {
  let r = rng();
  for (const k of KINDS) {
    r -= WEIGHTS[k];
    if (r < 0) return k;
  }
  return "div";
}

function addition(level: Level, rng: Rng): Question {
  if (rng() < level.threeShare) {
    const operands = [int(rng, level.three), int(rng, level.three), int(rng, level.three)];
    return { kind: "add", operands, ops: ["+", "+"], answer: operands[0] + operands[1] + operands[2] };
  }
  const a = int(rng, level.add[0]);
  const b = int(rng, level.add[1]);
  // The larger number usually goes on top, as it would be written down.
  const operands = rng() < 0.75 ? [Math.max(a, b), Math.min(a, b)] : [a, b];
  return { kind: "add", operands, ops: ["+"], answer: a + b };
}

/** A two-number difference, or three numbers with at least one minus where no step goes below zero. */
function subtraction(level: Level, rng: Rng): Question {
  if (rng() < level.threeShare) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const [a, b, c] = [int(rng, level.three), int(rng, level.three), int(rng, level.three)];
      const pattern = int(rng, [0, 2]);
      const ops: Op[] = pattern === 0 ? ["−", "+"] : pattern === 1 ? ["+", "−"] : ["−", "−"];
      const first = ops[0] === "+" ? a + b : a - b;
      const answer = ops[1] === "+" ? first + c : first - c;
      if (first >= 0 && answer >= 0) return { kind: "sub", operands: [a, b, c], ops, answer };
    }
  }
  const a = int(rng, level.sub[0]);
  const b = Math.min(int(rng, level.sub[1]), a - 1);
  return { kind: "sub", operands: [a, Math.max(1, b)], ops: ["−"], answer: a - Math.max(1, b) };
}

function multiplication(level: Level, rng: Rng): Question {
  const a = int(rng, level.mul[0]);
  const b = int(rng, level.mul[1]);
  const operands = rng() < 0.5 ? [a, b] : [b, a];
  return { kind: "mul", operands, ops: ["×"], answer: a * b };
}

function division(level: Level, rng: Rng): Question {
  const divisor = int(rng, level.div.divisor);
  const quotient = int(rng, level.div.quotient);
  return { kind: "div", operands: [divisor * quotient, divisor], ops: ["÷"], answer: quotient };
}

const MAKERS: Record<Kind, (level: Level, rng: Rng) => Question> = { add: addition, sub: subtraction, mul: multiplication, div: division };

export const sameQuestion = (a: Question, b: Question) => a.kind === b.kind && a.operands.length === b.operands.length && a.operands.every((n, i) => n === b.operands[i]) && a.ops.every((o, i) => o === b.ops[i]);

/** The next question; never the same as the one before it. */
export function nextQuestion(level: Level, rng: Rng, previous: Question | null = null): Question {
  for (let attempt = 0; attempt < 20; attempt++) {
    const q = MAKERS[pickKind(rng)](level, rng);
    if (!previous || !sameQuestion(q, previous)) return q;
  }
  return MAKERS.add(level, rng);
}

/** "44 − 4 + 5". */
export const promptOf = (q: Question): string => q.operands.map((n, i) => (i === 0 ? String(n) : `${q.ops[i - 1]} ${n}`)).join(" ");

const digits = (n: number) => String(n).length;

/**
 * Seconds a player rated 1000 takes on a question, by how much there is to work through. The rating uses it to decide what score
 * to expect; it is a model, not a measurement.
 */
export function questionCost(q: Question): number {
  if (q.kind === "mul") {
    const [a, b] = q.operands;
    return 1 + 0.9 * digits(a) * digits(b) + (a > 12 || b > 12 ? 0.5 : 0);
  }
  if (q.kind === "div") return 1 + 0.9 * digits(q.answer) * digits(q.operands[1]);
  return 0.8 + 0.5 * q.operands.reduce((n, x) => n + digits(x), 0);
}
