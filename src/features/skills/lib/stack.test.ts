import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseStacked } from "./stack";

describe("parseStacked", () => {
  it("stacks a two-operand prompt", () => {
    assert.deepEqual(parseStacked("44 − 7"), [
      { op: null, value: "44" },
      { op: "−", value: "7" },
    ]);
  });
  it("stacks chained terms and multi-digit numbers", () => {
    assert.deepEqual(parseStacked("6 + 5 + 1234"), [
      { op: null, value: "6" },
      { op: "+", value: "5" },
      { op: "+", value: "1234" },
    ]);
  });
  it("returns null for sentences and non-arithmetic prompts", () => {
    assert.equal(parseStacked("What is 25% of 80?"), null);
    assert.equal(parseStacked("2^3 × 2^4"), null);
    assert.equal(parseStacked("12"), null);
  });
});
