import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lessonProblems } from "@/features/games/shared/lib/tutorial";
import { isComplete, rulesFor } from "./game";
import { solvePuzzle } from "./solver";
import { PUZZLE_CORRIDORS, PUZZLE_FIRST, PUZZLE_WALLS, TRAP_PATH, corridors, drawn, zipLesson, zipPicture } from "./tutorial";

describe("zip tutorial", () => {
  it("is a sound lesson: every step starts undone and Show me finishes it", () => {
    assert.deepEqual(lessonProblems(zipLesson()), []);
  });

  it("uses boards that can be solved", () => {
    for (const puzzle of [PUZZLE_FIRST, PUZZLE_WALLS, PUZZLE_CORRIDORS]) assert.ok(solvePuzzle(rulesFor(puzzle).puzzle, { limit: 1 }).count >= 1, puzzle);
  });

  it("teaches walls on boards with exactly one route", () => {
    assert.equal(solvePuzzle(rulesFor(PUZZLE_WALLS).puzzle, { limit: 3 }).count, 1);
    assert.equal(solvePuzzle(rulesFor(PUZZLE_CORRIDORS).puzzle, { limit: 3 }).count, 1);
  });

  it("draws a trap that really cannot be finished", () => {
    const result = solvePuzzle(rulesFor(PUZZLE_FIRST).puzzle, { limit: 10 });
    for (const solution of [result.first, result.second]) assert.notDeepEqual(solution?.slice(0, 3), TRAP_PATH.slice(0, 3));
    assert.equal(isComplete(drawn(PUZZLE_FIRST, TRAP_PATH)), false);
  });

  it("points at squares the path has to pass straight through", () => {
    const solution = solvePuzzle(rulesFor(PUZZLE_CORRIDORS).puzzle, { limit: 1 }).first as number[];
    const found = corridors(PUZZLE_CORRIDORS);
    assert.ok(found.length > 0);
    for (const cell of found) {
      const at = solution.indexOf(cell);
      assert.ok(at > 0 && at < solution.length - 1, `square ${cell} is inside the path`);
    }
  });

  it("has a picture for every slide", () => {
    for (const slide of zipLesson().slides) assert.ok(zipPicture(slide.picture).path.length > 0, slide.picture);
  });
});
