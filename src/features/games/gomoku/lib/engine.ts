/** Gomoku: five in a row on a 15 x 15 board. Pure functions; the board is a flat array, row by row. */

export const SIZE = 15;
export type Stone = 1 | 2;
/** 0 empty, 1 black (moves first), 2 white. */
export type Point = 0 | Stone;
export type Board = Point[];
export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

export const emptyBoard = (): Board => Array<Point>(SIZE * SIZE).fill(0);
export const other = (s: Stone): Stone => (s === 1 ? 2 : 1);

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const inside = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

/** A new board with the stone placed (the old one is not changed). */
export function place(board: Board, index: number, stone: Stone): Board {
  const next = board.slice();
  next[index] = stone;
  return next;
}

/** The run of five or more through `index` for the stone there, or null. */
export function winningLine(board: Board, index: number): number[] | null {
  const stone = board[index];
  if (stone === 0) return null;
  const r0 = Math.floor(index / SIZE);
  const c0 = index % SIZE;
  for (const [dr, dc] of DIRECTIONS) {
    const line = [index];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (inside(r, c) && board[r * SIZE + c] === stone) {
        line.push(r * SIZE + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

export const isFull = (board: Board): boolean => board.every((p) => p !== 0);

/** Run length through `index` for `stone` (as if it were placed there) and how many of its two ends are open, per direction. */
function runs(board: Board, index: number, stone: Stone): { len: number; open: number }[] {
  const r0 = Math.floor(index / SIZE);
  const c0 = index % SIZE;
  return DIRECTIONS.map(([dr, dc]) => {
    let len = 1;
    let open = 0;
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (inside(r, c) && board[r * SIZE + c] === stone) {
        len++;
        r += dr * sign;
        c += dc * sign;
      }
      if (inside(r, c) && board[r * SIZE + c] === 0) open++;
    }
    return { len, open };
  });
}

/** How good a stone at `index` is for `stone`, from the lines it would make. Five wins, an open four cannot be stopped. */
export function pointScore(board: Board, index: number, stone: Stone): number {
  let total = 0;
  for (const { len, open } of runs(board, index, stone)) {
    if (len >= 5) total += 100000;
    else if (open === 0) total += 0;
    else if (len === 4) total += open === 2 ? 10000 : 1000;
    else if (len === 3) total += open === 2 ? 1000 : 100;
    else if (len === 2) total += open === 2 ? 100 : 10;
    else total += 1;
  }
  return total;
}

/** Empty cells within two steps of a stone; the middle when the board is empty. */
export function candidates(board: Board): number[] {
  if (board.every((p) => p === 0)) return [Math.floor((SIZE * SIZE) / 2)];
  const near = new Set<number>();
  board.forEach((p, i) => {
    if (p === 0) return;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (inside(r + dr, c + dc) && board[(r + dr) * SIZE + c + dc] === 0) near.add((r + dr) * SIZE + c + dc);
  });
  return [...near];
}

const centreBonus = (index: number): number => {
  const r = Math.floor(index / SIZE) - 7;
  const c = (index % SIZE) - 7;
  return 14 - (Math.abs(r) + Math.abs(c));
};

/** One-move rating: what I gain plus what I stop the other side gaining. */
function moveRating(board: Board, index: number, me: Stone): number {
  return pointScore(board, index, me) + 0.95 * pointScore(board, index, other(me)) + centreBonus(index) * 0.1;
}

/**
 * The computer's move. Easy: a good move picked from the best six, sometimes any near cell (it still takes a win and stops a four).
 * Medium: the best one-move rating. Hard: also looks at the best answer the other side would have to each strong move.
 */
export function chooseMove(board: Board, me: Stone, difficulty: Difficulty, rng: () => number = Math.random): number {
  const cells = candidates(board);
  if (cells.length === 1) return cells[0];
  const rated = cells.map((i) => ({ i, score: moveRating(board, i, me) })).sort((a, b) => b.score - a.score);
  const winNow = rated.find((m) => pointScore(board, m.i, me) >= 100000);
  if (winNow) return winNow.i;
  const mustBlock = rated.find((m) => pointScore(board, m.i, other(me)) >= 100000);
  if (mustBlock) return mustBlock.i;

  if (difficulty === "easy") {
    if (rng() < 0.3) return cells[Math.floor(rng() * cells.length)];
    const top = rated.slice(0, 6);
    return top[Math.floor(rng() * top.length)].i;
  }
  if (difficulty === "medium") return rated[0].i;

  let best = rated[0].i;
  let bestValue = -Infinity;
  for (const move of rated.slice(0, 10)) {
    const after = place(board, move.i, me);
    let reply = 0;
    for (const o of candidates(after)) reply = Math.max(reply, pointScore(after, o, other(me)));
    // Leaving the other side a win, or an open four, is the one thing to avoid.
    const value = move.score - 0.9 * reply;
    if (value > bestValue) {
      bestValue = value;
      best = move.i;
    }
  }
  return best;
}
