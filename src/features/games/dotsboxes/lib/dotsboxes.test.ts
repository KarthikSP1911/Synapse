import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { boxEdges, chooseEdge, drawEdge, edgeBoxes, edgeCount, hEdge, isOver, newGame, openEdges, safeEdges, vEdge, winner, type Difficulty, type State } from "./engine";

const draw = (s: State, ...edges: number[]): State => edges.reduce(drawEdge, s);
/** Draws three sides of box 0 on a board of n, leaving the right side open. Players alternate on the way. */
const threeSides = (n: number): State => draw(newGame(n), hEdge(n, 0, 0), hEdge(n, 1, 0), vEdge(n, 0, 0));

describe("dots and boxes: rules", () => {
  it("numbers every edge once and each box has four distinct edges", () => {
    for (const n of [3, 4, 5]) {
      const all = new Set<number>();
      for (let b = 0; b < n * n; b++) for (const e of boxEdges(n, b)) all.add(e);
      assert.equal(all.size, edgeCount(n));
      for (let e = 0; e < edgeCount(n); e++) assert.ok(edgeBoxes(n, e).length >= 1 && edgeBoxes(n, e).length <= 2);
    }
  });

  it("switches turn on a line that closes nothing", () => {
    const s = drawEdge(newGame(3), 0);
    assert.equal(s.turn, 2);
    assert.equal(drawEdge(s, 0), s, "an edge cannot be drawn twice");
  });

  it("gives a box and another turn to whoever closes it", () => {
    const s = drawEdge(threeSides(3), vEdge(3, 0, 1));
    assert.equal(s.boxes[0], s.edges[vEdge(3, 0, 1)]);
    assert.equal(s.scores[0] + s.scores[1], 1);
    assert.equal(s.turn, s.boxes[0], "the closer moves again");
  });

  it("one line can close two boxes", () => {
    const n = 3;
    // Boxes 0 and 1 share the vertical edge v(0,1). Draw their other sides first.
    const s = draw(newGame(n), hEdge(n, 0, 0), hEdge(n, 1, 0), vEdge(n, 0, 0), hEdge(n, 0, 1), hEdge(n, 1, 1), vEdge(n, 0, 2));
    const closed = drawEdge(s, vEdge(n, 0, 1));
    assert.equal(closed.scores[0] + closed.scores[1], 2);
  });

  it("ends when all boxes are taken and names the winner", () => {
    let s = newGame(3);
    while (!isOver(s)) s = drawEdge(s, openEdges(s)[0]);
    assert.equal(s.scores[0] + s.scores[1], 9);
    assert.equal(winner(s) === null, s.scores[0] === s.scores[1]);
  });
});

describe("dots and boxes: computer", () => {
  for (const d of ["medium", "hard"] as Difficulty[]) {
    it(`${d}: takes a box that is on offer`, () => {
      const s = threeSides(4);
      assert.equal(chooseEdge(s, d), vEdge(4, 0, 1));
    });

    it(`${d}: does not draw a third side while a safe line exists`, () => {
      const s = draw(newGame(4), hEdge(4, 0, 0), hEdge(4, 1, 0));
      for (let k = 0; k < 20; k++) {
        const e = chooseEdge(s, d, () => (k + 1) / 21);
        assert.ok(safeEdges(s).includes(e), `chose ${e}`);
      }
    });
  }

  it("hard plays a move whose margin equals plain exhaustive search", () => {
    // Margin for the player to move, by brute force through the public rules (no memo, no shortcuts).
    const naive = (s: State): number => {
      if (isOver(s)) return 0;
      let best = -Infinity;
      for (const e of openEdges(s)) {
        const t = drawEdge(s, e);
        const gain = t.scores[s.turn - 1] - s.scores[s.turn - 1] - (t.scores[2 - s.turn] - s.scores[2 - s.turn]);
        best = Math.max(best, t.turn === s.turn ? gain + naive(t) : gain - naive(t));
      }
      return best;
    };
    let seed = 12345;
    const rng = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let g = 0; g < 12; g++) {
      let s = newGame(3);
      while (openEdges(s).length > 8) s = drawEdge(s, openEdges(s)[Math.floor(rng() * openEdges(s).length)]);
      const chosen = drawEdge(s, chooseEdge(s, "hard", rng));
      const gain = chosen.scores[s.turn - 1] - s.scores[s.turn - 1] - (chosen.scores[2 - s.turn] - s.scores[2 - s.turn]);
      const margin = chosen.turn === s.turn ? gain + naive(chosen) : gain - naive(chosen);
      assert.equal(margin, naive(s), `game ${g}`);
    }
  });

  it("every level always returns a legal line on a full game", () => {
    for (const d of ["easy", "medium", "hard"] as Difficulty[]) {
      let s = newGame(4);
      let guard = 0;
      while (!isOver(s) && guard++ < 100) {
        const e = chooseEdge(s, d);
        assert.ok(openEdges(s).includes(e));
        s = drawEdge(s, e);
      }
      assert.ok(isOver(s));
    }
  });

  it("hard beats easy on 3x3 across many games", () => {
    let hardWins = 0;
    let easyWins = 0;
    for (let g = 0; g < 10; g++) {
      let s = newGame(3);
      // Alternate who moves first.
      while (!isOver(s)) {
        const hardToMove = (s.turn === 1) === (g % 2 === 0);
        s = drawEdge(s, chooseEdge(s, hardToMove ? "hard" : "easy"));
      }
      const w = winner(s);
      if (w !== null && (w === 1) === (g % 2 === 0)) hardWins++;
      else if (w !== null) easyWins++;
    }
    assert.ok(hardWins > easyWins, `hard ${hardWins}, easy ${easyWins}`);
  });
});
