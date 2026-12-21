import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { chord, flagsLeft, LEVEL_CONFIG, LEVELS, neighbours, newGame, reveal, seededRng, toggleFlag, type Game } from "./engine";

const mineCount = (g: Game) => g.cells.filter((c) => c.mine).length;

describe("minesweeper", () => {
  it("places the right number of mines and keeps the first tap and its neighbours clear", () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 20; seed++) {
        const start = newGame(level);
        const tap = Math.floor(start.cells.length / 2) + (seed % 5);
        const g = reveal(start, tap, seededRng(seed));
        assert.equal(g.status === "playing" || g.status === "won", true);
        assert.equal(mineCount(g), LEVEL_CONFIG[level].mines);
        assert.equal(g.cells[tap].mine, false);
        for (const n of neighbours(g, tap)) assert.equal(g.cells[n].mine, false);
      }
    }
  });

  it("is safe even when the first tap is in a corner", () => {
    const g = reveal(newGame("beginner"), 0, seededRng(7));
    assert.equal(g.cells[0].revealed, true);
    assert.equal(g.status, "playing");
  });

  it("counts neighbouring mines", () => {
    const g = reveal(newGame("beginner"), 40, seededRng(3));
    for (let i = 0; i < g.cells.length; i++) assert.equal(g.cells[i].adjacent, neighbours(g, i).filter((n) => g.cells[n].mine).length);
  });

  it("opens a whole empty area from a zero", () => {
    const g = reveal(newGame("beginner"), 40, seededRng(3));
    assert.equal(g.cells[40].adjacent, 0, "first tap is always a zero");
    for (const n of neighbours(g, 40)) assert.equal(g.cells[n].revealed, true);
  });

  it("loses on a mine and shows the other mines", () => {
    let g = reveal(newGame("beginner"), 40, seededRng(5));
    const mine = g.cells.findIndex((c) => c.mine);
    g = reveal(g, mine);
    assert.equal(g.status, "lost");
    assert.equal(g.exploded, mine);
    assert.ok(g.cells.filter((c) => c.mine).every((c) => c.revealed));
  });

  it("wins when every safe cell is open", () => {
    let g = reveal(newGame("beginner"), 40, seededRng(9));
    for (let i = 0; i < g.cells.length && g.status === "playing"; i++) if (!g.cells[i].mine) g = reveal(g, i);
    assert.equal(g.status, "won");
    assert.equal(flagsLeft(g), 0);
  });

  it("flags toggle, are not opened by a tap, and do not start the game", () => {
    let g = toggleFlag(newGame("beginner"), 5);
    assert.equal(g.status, "ready");
    assert.equal(flagsLeft(g), 9);
    g = reveal(g, 5);
    assert.equal(g.cells[5].revealed, false);
    g = toggleFlag(g, 5);
    assert.equal(flagsLeft(g), 10);
  });

  it("chording opens the neighbours of a satisfied number and loses on a wrong flag", () => {
    const base = reveal(newGame("beginner"), 40, seededRng(11));
    const index = base.cells.findIndex((c) => c.revealed && c.adjacent > 0);
    assert.ok(index >= 0);
    const around = neighbours(base, index);
    // Flag exactly the mines around it: chording is safe.
    let right = base;
    for (const n of around) if (right.cells[n].mine) right = toggleFlag(right, n);
    right = chord(right, index);
    assert.notEqual(right.status, "lost");
    for (const n of around) if (!right.cells[n].mine) assert.equal(right.cells[n].revealed, true);
    // Flag a safe neighbour instead of a mine: chording opens the real mine.
    const mine = around.find((n) => base.cells[n].mine) as number;
    const safe = around.find((n) => !base.cells[n].mine && !base.cells[n].revealed);
    if (safe !== undefined) {
      let wrong = base;
      for (const n of around) if (n !== mine && base.cells[n].mine) wrong = toggleFlag(wrong, n);
      wrong = toggleFlag(wrong, safe);
      assert.equal(chord(wrong, index).status, "lost");
    }
  });

  it("is deterministic for a seed", () => {
    const a = reveal(newGame("intermediate"), 100, seededRng(42));
    const b = reveal(newGame("intermediate"), 100, seededRng(42));
    assert.deepEqual(a.cells.map((c) => c.mine), b.cells.map((c) => c.mine));
  });
});
