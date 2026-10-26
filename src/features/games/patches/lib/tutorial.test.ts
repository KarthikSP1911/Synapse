import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lessonProblems } from "@/features/games/shared/lib/tutorial";
import { isComplete, puzzleFor } from "./game";
import { hasUniqueSolution } from "./solver";
import { PUZZLE_BASICS, PUZZLE_WHAT_IF, forcedSequence, patchesLesson, patchesPicture, placed } from "./tutorial";

describe("patches tutorial", () => {
  it("is a sound lesson: every step starts undone and Show me finishes it", () => {
    assert.deepEqual(lessonProblems(patchesLesson()), []);
  });

  it("teaches on boards that have exactly one solution", () => {
    for (const text of [PUZZLE_BASICS, PUZZLE_WHAT_IF]) assert.equal(hasUniqueSolution(puzzleFor(text)), true, text);
  });

  it("has the techniques it claims: forced clues, a square only one clue reaches, and a what-if", () => {
    assert.ok(forcedSequence(PUZZLE_BASICS).some((s) => s.kind === "clue"));
    assert.ok(forcedSequence(PUZZLE_BASICS).some((s) => s.kind === "cell"));
    assert.ok(forcedSequence(PUZZLE_WHAT_IF).some((s) => s.kind === "look"));
    assert.ok(puzzleFor(PUZZLE_BASICS).clues.some((c) => c.shape !== null));
  });

  it("walks every board to the end by the hints' own logic", () => {
    for (const text of [PUZZLE_BASICS, PUZZLE_WHAT_IF]) {
      const sequence = forcedSequence(text);
      assert.equal(isComplete(placed(text, sequence.map((s) => s.clue))), true, text);
    }
  });

  it("finishes the last practice board only when every patch is drawn", () => {
    const steps = patchesLesson().practice;
    const last = steps[steps.length - 1];
    assert.equal(isComplete(last.start), false);
    assert.equal(isComplete(last.reveal), true);
  });

  it("has a picture for every slide", () => {
    for (const slide of patchesLesson().slides) assert.ok(patchesPicture(slide.picture), slide.picture);
  });
});
