import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "./categories";
import { SKILLS } from "@/features/skills/lib/types";

describe("hub categories", () => {
  const all = CATEGORIES.flatMap((c) => c.items);
  const items = all.filter((i) => !i.comingSoon);
  it("lists every skill and all thirteen games exactly once", () => {
    assert.equal(items.length, SKILLS.length + 13);
    assert.equal(new Set(items.map((i) => i.href)).size, items.length);
    assert.equal(new Set(items.map((i) => i.ratingKey)).size, items.length);
  });
  it("puts each item in the intended tab", () => {
    const byTab = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.items.filter((i) => !i.comingSoon).map((i) => i.gameId ?? i.skill)]));
    assert.deepEqual(byTab.memory, ["recall", "nback"]);
    assert.deepEqual(byTab.puzzle, ["sudoku", "queens", "zip", "patches"]);
    assert.deepEqual(byTab.strategy, ["game2048", "gomoku", "minesweeper", "dotsboxes"]);
    assert.ok(byTab.math.includes("mindsprint"));
    // Sprint Duel sits just above Ability Duel.
    assert.equal(byTab.math.indexOf("sprintduel") + 1, byTab.math.indexOf("abilityduel"));
  });
  it("announces Word List Recall and Mental Rotation in the Memory tab without making them playable", () => {
    const soon = all.filter((i) => i.comingSoon);
    assert.deepEqual(soon.map((i) => i.title), ["Word List Recall", "Mental Rotation"]);
    const memory = CATEGORIES.find((c) => c.id === "memory")!.items;
    assert.ok(soon.every((i) => memory.includes(i) && i.gameId === undefined));
  });
});
