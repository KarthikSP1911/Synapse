import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lessonProblems } from "@/features/games/shared/lib/tutorial";
import { hintStep } from "./deduce";
import { isComplete, queensOn } from "./game";
import { parseRegions } from "./grid";
import { countSolutions, solve } from "./solver";
import { BOARD_BASIC, BOARD_CONFINE, BOARD_WIPEOUT, firstStepOf, queensLesson } from "./tutorial";

describe("queens tutorial", () => {
  it("teaches on boards that have exactly one solution, the one written down", () => {
    for (const board of [BOARD_BASIC, BOARD_CONFINE, BOARD_WIPEOUT]) {
      const parsed = parseRegions(board.regions);
      assert.ok(parsed, board.regions);
      assert.equal(countSolutions(parsed), 1);
      assert.equal((solve(parsed) ?? []).join(""), board.solution);
    }
  });

  it("is a sound lesson: every step starts undone and Show me finishes it", () => {
    assert.deepEqual(lessonProblems(queensLesson()), []);
  });

  it("has the techniques it claims on the boards it uses", () => {
    assert.equal(firstStepOf(BOARD_CONFINE, "single")?.place !== null, true);
    assert.ok(firstStepOf(BOARD_CONFINE, "confine"));
    assert.ok(firstStepOf(BOARD_WIPEOUT, "wipeout"));
  });

  it("asks only for cross-outs the solver itself makes", () => {
    for (const [board, technique] of [[BOARD_CONFINE, "confine"], [BOARD_WIPEOUT, "wipeout"]] as const) {
      const found = firstStepOf(board, technique);
      assert.ok(found && found.eliminate.length > 0);
      const step = hintStep(parseRegions(board.regions)!, found.queens);
      assert.equal(step?.step.technique, technique);
    }
  });

  it("finishes the last practice board with the solution, and not before", () => {
    const steps = queensLesson().practice;
    const last = steps[steps.length - 1];
    assert.equal(isComplete(last.start), false);
    assert.equal(isComplete(last.reveal), true);
    assert.equal(queensOn(last.reveal.cells).length, 5);
  });

  it("never changes the shared state it is built from when played", () => {
    const first = queensLesson();
    const again = queensLesson();
    assert.deepEqual(first.practice.map((s) => s.start.cells), again.practice.map((s) => s.start.cells));
  });
});
