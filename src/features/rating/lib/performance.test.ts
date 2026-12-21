import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { puzzlePerformance, skillPerformance } from "./performance";
import type { GuestAttempt } from "@/features/offline/lib/guest/storage";

const attempt = (isCorrect: boolean, responseTimeMs = 3000, difficulty = "intermediate"): GuestAttempt => ({
  questionId: "q",
  skill: "addition",
  exerciseType: "add",
  difficulty,
  prompt: "1 + 1",
  correctAnswerText: "2",
  userAnswerText: "2",
  isCorrect,
  outcome: isCorrect ? "correct" : "incorrect",
  hinted: false,
  responseTimeMs,
  at: 0,
});

describe("skillPerformance", () => {
  it("ignores sessions that are too short", () => assert.equal(skillPerformance([attempt(true), attempt(true)]), null));
  it("gives full marks for fast, perfect play and less for misses", () => {
    const perfect = skillPerformance([attempt(true), attempt(true), attempt(true)]);
    const mixed = skillPerformance([attempt(true), attempt(false), attempt(true)]);
    assert.equal(perfect?.performance, 1);
    assert.ok(mixed && perfect && mixed.performance < perfect.performance);
  });
});

describe("puzzlePerformance", () => {
  const solved = { difficulty: "easy", completed: true, elapsedMs: 30_000, hintsUsed: 0 };
  it("scores an abandoned puzzle 0", () => assert.equal(puzzlePerformance("queens", { ...solved, completed: false }).performance, 0));
  it("gives a fast solve full marks and docks hints", () => {
    assert.equal(puzzlePerformance("queens", solved).performance, 1);
    assert.ok(puzzlePerformance("queens", { ...solved, hintsUsed: 2 }).performance < 1);
  });
  it("never goes below 0.5 for a slow solve", () => assert.equal(puzzlePerformance("queens", { ...solved, elapsedMs: 3_600_000 }).performance, 0.5));
});
