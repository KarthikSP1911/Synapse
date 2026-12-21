import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { highlightedSide, outcomeFromScores, resultHeadline } from "./result";

describe("resultHeadline", () => {
  it("says the outcome when the game has no wording of its own", () => {
    assert.equal(resultHeadline("won"), "You won");
    assert.equal(resultHeadline("lost"), "You lost");
    assert.equal(resultHeadline("draw"), "Draw");
    assert.equal(resultHeadline("done"), "Finished");
  });

  it("prefers the game's own title, unless it is blank", () => {
    assert.equal(resultHeadline("done", "Game over"), "Game over");
    assert.equal(resultHeadline("won", "  "), "You won");
  });
});

describe("outcomeFromScores", () => {
  it("compares the two scores", () => {
    assert.equal(outcomeFromScores(7, 2), "won");
    assert.equal(outcomeFromScores(2, 7), "lost");
    assert.equal(outcomeFromScores(4, 4), "draw");
  });
});

describe("highlightedSide", () => {
  it("colours the winner's number", () => {
    assert.equal(highlightedSide("won"), 0);
    assert.equal(highlightedSide("lost"), 1);
    assert.equal(highlightedSide("draw"), null);
    assert.equal(highlightedSide("done"), null);
  });
});
