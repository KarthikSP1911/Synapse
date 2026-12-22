import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TIP_GROUPS, evaluate } from "./tips";

describe("tips and tricks", () => {
  it("has worked examples whose answers are right", () => {
    for (const group of TIP_GROUPS) {
      for (const tip of group.tips) assert.equal(evaluate(tip.example.question), tip.example.answer, `${tip.id}: ${tip.example.question}`);
    }
  });

  it("gives every tip a unique id, a rule and some working", () => {
    const ids = TIP_GROUPS.flatMap((g) => g.tips.map((t) => t.id));
    assert.equal(new Set(ids).size, ids.length);
    for (const tip of TIP_GROUPS.flatMap((g) => g.tips)) assert.ok(tip.rule.length > 20 && tip.example.steps.length > 0, tip.id);
  });
});
