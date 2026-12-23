/**
 * Solve quality: every correct answer is graded by how fast it was compared with the player's own earlier
 * correct answers on the same skill. Wrong, skipped and timed-out answers are not graded.
 */

export const GRADES = ["zap", "rush", "pace", "crawl", "freeze"] as const;
export type Grade = (typeof GRADES)[number];

export interface Cutoffs {
  /** Times in ms: at or under p5 is a Zap, over p95 is a Freeze. */
  p5: number;
  p25: number;
  p75: number;
  p95: number;
  /** "history" when worked out from the player's own answers, "default" while there are too few. */
  source: "history" | "default";
  /** How many past correct answers the cut-offs came from (0 for defaults). */
  sample: number;
}

/** Fewer past correct answers than this and the fixed defaults are used instead. */
export const MIN_HISTORY = 20;

type Fixed = Pick<Cutoffs, "p5" | "p25" | "p75" | "p95">;

const GENERIC: Fixed = { p5: 1500, p25: 3000, p75: 7000, p95: 12000 };

/** Rough speeds used until a player has enough history. Hand-set, not measured. */
const DEFAULTS: Record<string, Fixed> = {
  addition: { p5: 1200, p25: 2200, p75: 5000, p95: 9000 },
  subtraction: { p5: 1200, p25: 2200, p75: 5000, p95: 9000 },
  multiplication: { p5: 1200, p25: 2200, p75: 5000, p95: 9000 },
  division: { p5: 1500, p25: 2800, p75: 6000, p95: 10000 },
  square: { p5: 1500, p25: 3000, p75: 6000, p95: 11000 },
  percentage: { p5: 2000, p25: 4000, p75: 9000, p95: 16000 },
  fraction: { p5: 2500, p25: 5000, p75: 11000, p95: 20000 },
  exponents: { p5: 2000, p25: 4000, p75: 9000, p95: 16000 },
  mindsprint: { p5: 2500, p25: 4500, p75: 9000, p95: 15000 },
  sprintduel: { p5: 1200, p25: 2200, p75: 5000, p95: 9000 },
};

export function defaultCutoffs(key: string): Cutoffs {
  return { ...(DEFAULTS[key] ?? GENERIC), source: "default", sample: 0 };
}

/** The p-th percentile (0-100) of an ascending list, by linear interpolation. */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

/** Cut-offs from the player's past correct times, or the defaults for `key` when there are too few. */
export function computeCutoffs(pastCorrectMs: readonly number[], key: string): Cutoffs {
  const times = pastCorrectMs.filter((t) => Number.isFinite(t) && t > 0).sort((a, b) => a - b);
  if (times.length < MIN_HISTORY) return defaultCutoffs(key);
  return {
    p5: percentile(times, 5),
    p25: percentile(times, 25),
    p75: percentile(times, 75),
    p95: percentile(times, 95),
    source: "history",
    sample: times.length,
  };
}

export function gradeOf(timeMs: number, c: Cutoffs): Grade {
  if (timeMs <= c.p5) return "zap";
  if (timeMs <= c.p25) return "rush";
  if (timeMs <= c.p75) return "pace";
  if (timeMs <= c.p95) return "crawl";
  return "freeze";
}

export const GRADE_LABEL: Record<Grade, string> = { zap: "Zap", rush: "Rush", pace: "Pace", crawl: "Crawl", freeze: "Freeze" };

export const GRADE_BLURB: Record<Grade, { range: string; text: string }> = {
  zap: { range: "Fastest 5%", text: "Lightning fast. You did not calculate, you just knew. This is what mastery looks like." },
  rush: { range: "Fastest 6-25%", text: "Smooth and sharp. Fast and clean: the zone strong players live in." },
  pace: { range: "Middle 50%", text: "Your usual speed. You got it done at the expected pace. Solid, not spectacular." },
  crawl: { range: "Slower than 75%", text: "You lost a step. The friction showed. This one deserves more practice time." },
  freeze: { range: "Slowest 5%", text: "Mind went blank. The answer came, but far too late. Make it a training target." },
};
