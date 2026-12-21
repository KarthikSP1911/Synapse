import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyse, runShape, type AnalysisItem } from "./analysis";
import { MIN_HISTORY, computeCutoffs, defaultCutoffs, gradeOf, percentile } from "./grades";

const item = (outcome: AnalysisItem["outcome"], timeMs: number, extra: Partial<AnalysisItem> = {}): AnalysisItem => ({
  label: "2 × 3",
  yourAnswer: "6",
  correctAnswer: "6",
  outcome,
  timeMs,
  ...extra,
});

describe("percentile", () => {
  it("interpolates and handles empty and single lists", () => {
    assert.equal(percentile([], 50), 0);
    assert.equal(percentile([7], 95), 7);
    assert.equal(percentile([1, 2, 3, 4, 5], 50), 3);
    assert.equal(percentile([10, 20], 25), 12.5);
  });
});

describe("computeCutoffs", () => {
  it("uses defaults until there is enough history", () => {
    const c = computeCutoffs(Array.from({ length: MIN_HISTORY - 1 }, () => 2000), "multiplication");
    assert.equal(c.source, "default");
    assert.deepEqual({ ...c }, { ...defaultCutoffs("multiplication") });
  });
  it("uses the player's own history, ignoring junk", () => {
    const times = Array.from({ length: 100 }, (_, i) => (i + 1) * 100);
    const c = computeCutoffs([...times, NaN, -5, 0], "multiplication");
    assert.equal(c.source, "history");
    assert.equal(c.sample, 100);
    assert.ok(c.p5 < c.p25 && c.p25 < c.p75 && c.p75 < c.p95);
  });
  it("falls back to a generic default for an unknown key", () => {
    assert.equal(defaultCutoffs("nope").source, "default");
  });
});

describe("gradeOf", () => {
  const c = { p5: 1, p25: 2, p75: 3, p95: 4, source: "history" as const, sample: 50 };
  it("grades on inclusive upper bounds", () => {
    assert.deepEqual([1, 2, 3, 4, 5].map((t) => gradeOf(t, c)), ["zap", "rush", "pace", "crawl", "freeze"]);
    assert.equal(gradeOf(0.5, c), "zap");
  });
});

describe("analyse", () => {
  const cutoffs = { p5: 1000, p25: 2000, p75: 4000, p95: 8000, source: "history" as const, sample: 50 };

  it("handles an empty session", () => {
    const a = analyse([], cutoffs);
    assert.equal(a.attempted, 0);
    assert.equal(a.accuracy, 0);
    assert.equal(a.fastestMs, null);
    assert.deepEqual(a.timeline, [{ t: 0, score: 0 }]);
  });

  it("grades only correct answers and counts them", () => {
    const a = analyse([item("correct", 500), item("incorrect", 500), item("correct", 9000), item("skipped", 100)], cutoffs);
    assert.deepEqual(a.items.map((i) => i.grade), ["zap", null, "freeze", null]);
    assert.equal(a.counts.zap, 1);
    assert.equal(a.counts.freeze, 1);
    assert.equal(Object.values(a.counts).reduce((x, y) => x + y, 0), a.correct);
    assert.equal(a.accuracy, 50);
  });

  it("builds a staircase timeline and tracks streaks", () => {
    const a = analyse([item("correct", 1000), item("correct", 2000), item("incorrect", 1000), item("correct", 3000)], cutoffs);
    assert.deepEqual(a.timeline, [
      { t: 0, score: 0 },
      { t: 1, score: 1 },
      { t: 3, score: 2 },
      { t: 7, score: 3 },
    ]);
    assert.equal(a.longestStreak, 2);
    assert.equal(a.totalSeconds, 7);
  });

  it("extends the line to the end when the session finishes on a miss", () => {
    const a = analyse([item("correct", 1000), item("incorrect", 4000)], cutoffs);
    assert.deepEqual(a.timeline[a.timeline.length - 1], { t: 5, score: 1 });
  });

  it("uses spanMs for the clock and groups by group", () => {
    const a = analyse([item("correct", 1000, { spanMs: 5000, group: "A" }), item("incorrect", 1000, { group: "A", hinted: true })], cutoffs);
    assert.equal(a.timeline[1].t, 5);
    assert.deepEqual(a.groups, [{ group: "A", attempted: 2, correct: 1, averageMs: 1000, correctMs: 1000, usualMs: null }]);
    assert.equal(a.hintsUsed, 1);
  });
});

describe("runShape", () => {
  const steps = (times: number[]) => [{ t: 0, score: 0 }, ...times.map((t, i) => ({ t, score: i + 1 }))];
  it("needs enough correct answers", () => {
    assert.equal(runShape(steps([1, 2, 3]), 10, 3), null);
    assert.equal(runShape([{ t: 0, score: 0 }], 0, 0), null);
  });
  it("tells a fast start, a late surge and a steady pace apart", () => {
    assert.equal(runShape(steps([1, 2, 3, 4, 9]), 10, 5), "Fast starter");
    assert.equal(runShape(steps([6, 7, 8, 9, 10]), 10, 5), "Late surge");
    assert.equal(runShape(steps([1, 3, 5, 6, 8, 10]), 10, 6), "Steady pace");
  });
});

describe("group comparison", () => {
  it("carries the player's usual time and the correct-only mean", () => {
    const cutoffs = { p5: 1, p25: 2, p75: 3, p95: 4, source: "history" as const, sample: 50 };
    const a = analyse([item("correct", 1000, { group: "A" }), item("incorrect", 5000, { group: "A" })], cutoffs, { A: 1500 });
    assert.equal(a.groups[0].correctMs, 1000);
    assert.equal(a.groups[0].usualMs, 1500);
  });
});
