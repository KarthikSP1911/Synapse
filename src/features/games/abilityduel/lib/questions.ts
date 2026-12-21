import type { Ability, DuelConfig } from "./config";

/** A source of numbers in [0, 1); `Math.random` in play, a fixed sequence in tests. */
export type Rng = () => number;

export interface Question {
  ability: Ability;
  /** The numbers the question is about. */
  operands: number[];
  prompt: string;
  /** GCD and LCM: one number. Prime factors: the primes, smallest first, repeated by multiplicity. */
  answer: number[];
  /** The answer as shown after a round, e.g. "2³ × 3 × 5". */
  answerText: string;
}

const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
  return true;
}

/** Prime factors in order, with repeats: 360 → [2, 2, 2, 3, 3, 5]. */
export function primeFactors(n: number): number[] {
  const out: number[] = [];
  let rest = n;
  for (let d = 2; d * d <= rest; d += d === 2 ? 1 : 2) {
    while (rest % d === 0) {
      out.push(d);
      rest /= d;
    }
  }
  if (rest > 1) out.push(rest);
  return out;
}

const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map((d) => SUPERSCRIPT[Number(d)]).join("");

/** [2, 2, 2, 3, 5] → "2³ × 3 × 5". */
export function factorText(primes: number[]): string {
  const groups: [number, number][] = [];
  for (const p of primes) {
    const last = groups[groups.length - 1];
    if (last && last[0] === p) last[1] += 1;
    else groups.push([p, 1]);
  }
  return groups.map(([p, k]) => (k > 1 ? `${p}${sup(k)}` : String(p))).join(" × ");
}

/**
 * Reads a typed factorisation: primes separated by ×, *, x, spaces or commas, with an optional exponent ("2^3×5" or "2×2×2×5").
 * Returns the primes sorted with repeats, or null when the text is not a list of numbers.
 */
export function parseFactors(text: string): number[] | null {
  const tokens = text.toLowerCase().split(/[^0-9^]+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const out: number[] = [];
  for (const token of tokens) {
    const m = /^(\d{1,7})(?:\^(\d{1,2}))?$/.exec(token);
    if (!m) return null;
    const base = Number(m[1]);
    const power = m[2] === undefined ? 1 : Number(m[2]);
    if (base < 2 || power < 1 || power > 40) return null;
    for (let i = 0; i < power; i++) out.push(base);
    if (out.length > 60) return null;
  }
  return out.sort((a, b) => a - b);
}

/** Whether the typed text is a right answer to the question. Factors may be given in any order. */
export function isCorrect(question: Question, text: string): boolean {
  if (question.ability === "factor") {
    const typed = parseFactors(text);
    return typed !== null && typed.length === question.answer.length && typed.every((p, i) => p === question.answer[i]);
  }
  return /^\d{1,9}$/.test(text.trim()) && Number(text) === question.answer[0];
}

/** The range numbers may come from in a given round: with `ramp`, it grows from 40% of the way to the top up to the full range over ten rounds. */
export function rangeFor(config: Pick<DuelConfig, "minValue" | "maxValue" | "ramp">, round: number): [number, number] {
  const { minValue: lo, maxValue: hi } = config;
  if (!config.ramp) return [lo, hi];
  const t = Math.min(1, Math.max(0, (round - 1) / 9));
  const top = Math.round(lo + (hi - lo) * (0.4 + 0.6 * t));
  return [lo, Math.max(top, lo + 4)];
}

/** `count` numbers in [lo, hi] that share a factor most of the time, so the answer is not nearly always 1. */
function relatedNumbers(lo: number, hi: number, count: number, rng: Rng, lcmCap: number | null): number[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const g = rng() < 0.75 ? int(rng, 2, Math.max(2, Math.min(24, Math.floor(hi / 3)))) : 1;
    const mLo = Math.max(1, Math.ceil(lo / g));
    const mHi = Math.floor(hi / g);
    if (mHi - mLo < count) continue;
    const nums = Array.from({ length: count }, () => g * int(rng, mLo, mHi));
    if (new Set(nums).size !== count) continue;
    if (lcmCap !== null && nums.reduce(lcm) > lcmCap) continue;
    return nums;
  }
  // The range is too narrow for the above: any distinct numbers will do.
  const nums = new Set<number>();
  while (nums.size < count) nums.add(int(rng, lo, hi));
  return [...nums];
}

function composite(lo: number, hi: number, rng: Rng): number {
  const from = Math.max(lo, 4);
  for (let attempt = 0; attempt < 400; attempt++) {
    const n = int(rng, from, Math.max(from, hi));
    if (!isPrime(n)) return n;
  }
  return from % 2 === 0 ? from : from + 1;
}

/** One question of a given ability, from the numbers allowed in this round. */
export function makeQuestion(ability: Ability, config: Pick<DuelConfig, "minValue" | "maxValue" | "ramp" | "operands">, round: number, rng: Rng): Question {
  const [lo, hi] = rangeFor(config, round);
  if (ability === "factor") {
    const n = composite(lo, hi, rng);
    const primes = primeFactors(n);
    return { ability, operands: [n], prompt: `Prime factors of ${n}`, answer: primes, answerText: factorText(primes) };
  }
  if (ability === "mod") {
    const b = int(rng, 2, Math.max(3, Math.min(hi, Math.floor(hi / 4))));
    const a = int(rng, Math.max(lo, b + 1), Math.max(lo, b + 1, hi));
    return { ability, operands: [a, b], prompt: `${a} % ${b}`, answer: [a % b], answerText: String(a % b) };
  }
  const count = config.operands;
  const nums = relatedNumbers(lo, hi, count, rng, ability === "lcm" ? hi * hi : null).sort((a, b) => a - b);
  const value = ability === "gcd" ? nums.reduce(gcd) : nums.reduce(lcm);
  return { ability, operands: nums, prompt: `${ability === "gcd" ? "GCD" : "LCM"}(${nums.join(", ")})`, answer: [value], answerText: String(value) };
}

/** The next question: a random pick among the abilities that are switched on. */
export function nextQuestion(config: Pick<DuelConfig, "abilities" | "minValue" | "maxValue" | "ramp" | "operands">, round: number, rng: Rng): Question {
  return makeQuestion(config.abilities[int(rng, 0, config.abilities.length - 1)], config, round, rng);
}
