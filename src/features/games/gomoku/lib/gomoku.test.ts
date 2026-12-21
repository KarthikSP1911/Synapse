import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { chooseMove, emptyBoard, isFull, place, SIZE, winningLine, type Board, type Stone } from "./engine";

const at = (r: number, c: number) => r * SIZE + c;
function put(board: Board, cells: [number, number][], stone: Stone): Board {
  return cells.reduce((b, [r, c]) => place(b, at(r, c), stone), board);
}
const line = (r: number, c: number, dr: number, dc: number, n: number): [number, number][] => Array.from({ length: n }, (_, k) => [r + dr * k, c + dc * k]);

describe("gomoku", () => {
  it("detects five in a row in all four directions", () => {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = line(4, 5, dr, dc, 5);
      const board = put(emptyBoard(), cells, 1);
      assert.equal(winningLine(board, at(...cells[2]))?.length, 5, `${dr},${dc}`);
    }
  });

  it("does not call four in a row a win, and does not mix colours", () => {
    const four = put(emptyBoard(), line(0, 0, 0, 1, 4), 1);
    assert.equal(winningLine(four, at(0, 1)), null);
    const mixed = put(put(emptyBoard(), line(2, 0, 0, 1, 2), 1), [[2, 2]], 2);
    assert.equal(winningLine(put(mixed, line(2, 3, 0, 1, 2), 1), at(2, 3)), null);
  });

  it("counts six or more as a win", () => {
    assert.ok(winningLine(put(emptyBoard(), line(7, 2, 0, 1, 6), 2), at(7, 4)));
  });

  it("opens in the middle", () => {
    assert.equal(chooseMove(emptyBoard(), 1, "hard"), at(7, 7));
  });

  for (const difficulty of ["easy", "medium", "hard"] as const) {
    it(`${difficulty}: takes a winning move`, () => {
      const board = put(put(emptyBoard(), line(7, 3, 0, 1, 4), 2), line(9, 3, 0, 1, 3), 1);
      const move = chooseMove(board, 2, difficulty);
      assert.ok([at(7, 2), at(7, 7)].includes(move), `got ${move}`);
    });

    it(`${difficulty}: blocks an open four`, () => {
      const board = put(put(emptyBoard(), line(7, 4, 0, 1, 4), 1), [[3, 3], [10, 10]], 2);
      const move = chooseMove(board, 2, difficulty, () => 0.5);
      assert.ok([at(7, 3), at(7, 8)].includes(move), `got ${move}`);
    });
  }

  it("hard blocks an open three before it becomes unstoppable", () => {
    const board = put(put(emptyBoard(), line(7, 5, 0, 1, 3), 1), [[3, 3], [11, 11]], 2);
    const move = chooseMove(board, 2, "hard");
    assert.ok([at(7, 4), at(7, 8)].includes(move), `got ${move}`);
  });

  it("detects a full board", () => {
    assert.equal(isFull(emptyBoard()), false);
    assert.equal(isFull(emptyBoard().map(() => 1 as const)), true);
  });
});
