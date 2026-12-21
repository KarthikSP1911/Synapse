import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "./categories";
import { SKILLS } from "@/features/skills/lib/types";

describe("hub categories", () => {
  const items = CATEGORIES.flatMap((c) => c.items);
  it("lists every skill and all twelve games exactly once", () => {
    assert.equal(items.length, SKILLS.length + 12);
    assert.equal(new Set(items.map((i) => i.href)).size, items.length);
    assert.equal(new Set(items.map((i) => i.ratingKey)).size, items.length);
  });
  it("puts each item in the intended tab", () => {
    const byTab = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.items.map((i) => i.gameId ?? i.skill)]));
    assert.deepEqual(byTab.memory, ["recall", "nback"]);
    assert.deepEqual(byTab.puzzle, ["sudoku", "queens", "zip", "patches"]);
    assert.deepEqual(byTab.strategy, ["game2048", "gomoku", "minesweeper", "dotsboxes"]);
    assert.ok(byTab.math.includes("mindsprint"));
  });
});
