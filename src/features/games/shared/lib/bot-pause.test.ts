import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { botPauseMs } from "./bot-pause";

/** A small seeded generator, so the runs repeat. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const samples = (n: number, f: (rng: () => number) => number) => {
  const rng = seeded(42);
  return Array.from({ length: n }, () => f(rng));
};

describe("botPauseMs", () => {
  it("keeps mid-game pauses in the base range, plus the occasional longer think", () => {
    const gomoku = samples(500, (rng) => botPauseMs("gomoku", { moveNumber: 10 }, rng));
    for (const ms of gomoku) assert.ok(ms >= 700 && ms <= 2500, String(ms));
    assert.ok(gomoku.some((ms) => ms > 1500), "some pauses run long");
    const dots = samples(500, (rng) => botPauseMs("dotsboxes", { moveNumber: 10 }, rng));
    for (const ms of dots) assert.ok(ms >= 650 && ms <= 2300, String(ms));
  });

  it("varies from move to move", () => {
    assert.ok(new Set(samples(20, (rng) => botPauseMs("gomoku", { moveNumber: 5 }, rng))).size > 10);
  });

  it("plays the opening moves faster", () => {
    const opening = samples(200, (rng) => botPauseMs("gomoku", { moveNumber: 0 }, rng));
    for (const ms of opening) assert.ok(ms >= 420 && ms <= 900, String(ms));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    assert.ok(mean(opening) < mean(samples(200, (rng) => botPauseMs("gomoku", { moveNumber: 6 }, rng))));
  });

  it("sweeps follow-up lines quickly", () => {
    for (const ms of samples(200, (rng) => botPauseMs("dotsboxes", { moveNumber: 8, followUp: true }, rng))) assert.ok(ms >= 300 && ms <= 500, String(ms));
  });
});
