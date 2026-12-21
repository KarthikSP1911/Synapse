/**
 * Dots and Boxes on an `n x n` grid of boxes. Players take turns drawing a line between two neighbouring dots; whoever
 * draws the fourth side of a box claims it and moves again. Pure functions: a state is never changed, a new one is returned.
 *
 * Edges are numbered: first the horizontal ones row by row (`(n + 1) * n` of them), then the vertical ones row by row
 * (`n * (n + 1)`). Box `(r, c)` has top `h(r, c)`, bottom `h(r + 1, c)`, left `v(r, c)` and right `v(r, c + 1)`.
 */

export type Player = 1 | 2;
export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];
export const SIZES = [3, 4, 5] as const;
export type Size = (typeof SIZES)[number];

export interface State {
  n: number;
  /** Who drew each edge, 0 for not drawn. */
  edges: (0 | Player)[];
  /** Who claimed each box, 0 for not yet. */
  boxes: (0 | Player)[];
  turn: Player;
  /** Boxes claimed by player 1 and player 2. */
  scores: [number, number];
  /** The last edge drawn, for highlighting. */
  last: number | null;
}

export const hCount = (n: number): number => (n + 1) * n;
export const edgeCount = (n: number): number => 2 * n * (n + 1);
export const hEdge = (n: number, r: number, c: number): number => r * n + c;
export const vEdge = (n: number, r: number, c: number): number => hCount(n) + r * (n + 1) + c;

/** The four edges of box `b`: top, bottom, left, right. */
export function boxEdges(n: number, b: number): [number, number, number, number] {
  const r = Math.floor(b / n);
  const c = b % n;
  return [hEdge(n, r, c), hEdge(n, r + 1, c), vEdge(n, r, c), vEdge(n, r, c + 1)];
}

/** The one or two boxes an edge belongs to. */
export function edgeBoxes(n: number, e: number): number[] {
  if (e < hCount(n)) {
    const r = Math.floor(e / n);
    const c = e % n;
    return [r > 0 ? (r - 1) * n + c : -1, r < n ? r * n + c : -1].filter((b) => b >= 0);
  }
  const k = e - hCount(n);
  const r = Math.floor(k / (n + 1));
  const c = k % (n + 1);
  return [c > 0 ? r * n + c - 1 : -1, c < n ? r * n + c : -1].filter((b) => b >= 0);
}

export function newGame(n: number): State {
  return { n, edges: Array(edgeCount(n)).fill(0), boxes: Array(n * n).fill(0), turn: 1, scores: [0, 0], last: null };
}

const sidesDrawn = (s: State, b: number): number => boxEdges(s.n, b).filter((e) => s.edges[e] !== 0).length;
export const isOver = (s: State): boolean => s.scores[0] + s.scores[1] === s.n * s.n;
export const winner = (s: State): Player | null => (s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 1 : 2);

/** Draws an edge for the player whose turn it is. A move that closes a box keeps the turn. Illegal moves return the same state. */
export function drawEdge(s: State, e: number): State {
  if (isOver(s) || e < 0 || e >= s.edges.length || s.edges[e] !== 0) return s;
  const edges = s.edges.slice();
  edges[e] = s.turn;
  const boxes = s.boxes.slice();
  const scores: [number, number] = [s.scores[0], s.scores[1]];
  let claimed = 0;
  for (const b of edgeBoxes(s.n, e)) {
    if (boxEdges(s.n, b).every((x) => edges[x] !== 0)) {
      boxes[b] = s.turn;
      scores[s.turn - 1]++;
      claimed++;
    }
  }
  const next = claimed > 0 ? s.turn : s.turn === 1 ? 2 : 1;
  return { n: s.n, edges, boxes, scores, turn: next, last: e };
}

export const openEdges = (s: State): number[] => s.edges.flatMap((v, e) => (v === 0 ? [e] : []));

/** Edges that close at least one box right now. */
export const capturingEdges = (s: State): number[] => openEdges(s).filter((e) => edgeBoxes(s.n, e).some((b) => sidesDrawn(s, b) === 3));

/** Edges that do not give the other player a box (they leave no box with three sides). */
export const safeEdges = (s: State): number[] => openEdges(s).filter((e) => edgeBoxes(s.n, e).every((b) => sidesDrawn(s, b) < 2));

/** How many boxes the other player could take straight away after this edge, if they took every one on offer. */
function giveAway(s: State, e: number): number {
  let t = drawEdge(s, e);
  const me = t.turn;
  if (me === s.turn) return 0; // it closed a box: nothing is given away yet
  let taken = 0;
  for (;;) {
    const grab = capturingEdges(t)[0];
    if (grab === undefined) return taken;
    const before = t.scores[me - 1];
    t = drawEdge(t, grab);
    taken += t.scores[me - 1] - before;
    if (t.turn !== me) return taken;
  }
}

/** The exact best box margin (mover minus the other player) from here, over every way of playing the remaining edges. */
function solve(s: State): { best: number; moves: Map<number, number> } {
  const n = s.n;
  const total = edgeCount(n);
  const drawn = s.edges.map((v) => v !== 0);
  const sides = Array.from({ length: n * n }, (_, b) => boxEdges(n, b).filter((e) => drawn[e]).length);
  const adj = Array.from({ length: total }, (_, e) => edgeBoxes(n, e));
  const memo = new Map<string, number>();
  const key = (): string => {
    let lo = 0;
    let hi = 0;
    for (let e = 0; e < total; e++) {
      if (!drawn[e]) continue;
      if (e < 30) lo |= 1 << e;
      else hi |= 1 << (e - 30);
    }
    return `${lo}:${hi}`;
  };
  const value = (): number => {
    const k = key();
    const known = memo.get(k);
    if (known !== undefined) return known;
    let best = -Infinity;
    for (let e = 0; e < total; e++) {
      if (drawn[e]) continue;
      best = Math.max(best, tryEdge(e));
    }
    if (best === -Infinity) best = 0;
    memo.set(k, best);
    return best;
  };
  const tryEdge = (e: number): number => {
    let closed = 0;
    for (const b of adj[e]) if (sides[b] === 3) closed++;
    drawn[e] = true;
    for (const b of adj[e]) sides[b]++;
    const v = closed > 0 ? closed + value() : -value();
    for (const b of adj[e]) sides[b]--;
    drawn[e] = false;
    return v;
  };
  const moves = new Map<number, number>();
  let best = -Infinity;
  for (let e = 0; e < total; e++) {
    if (drawn[e]) continue;
    const v = tryEdge(e);
    moves.set(e, v);
    best = Math.max(best, v);
  }
  return { best, moves };
}

/** With this few lines left the whole game can be searched. */
export const EXACT_LIMIT = 16;

const pick = <T>(items: T[], rng: () => number): T => items[Math.floor(rng() * items.length)];

/**
 * The computer's line for the current player.
 * - Easy: usually takes a box on offer, else any line that gives nothing away, else any line.
 * - Medium: always takes boxes, else a safe line, else the line that gives the fewest boxes away.
 * - Hard: like Medium, then with `EXACT_LIMIT` lines or fewer left it plays the best line by full search, which includes
 *   leaving the last two boxes of a chain for the other player to keep control.
 */
export function chooseEdge(s: State, difficulty: Difficulty, rng: () => number = Math.random): number {
  const open = openEdges(s);
  if (open.length === 1) return open[0];
  if (difficulty === "hard" && open.length <= EXACT_LIMIT) {
    const { best, moves } = solve(s);
    return pick([...moves].filter(([, v]) => v === best).map(([e]) => e), rng);
  }
  const grabs = capturingEdges(s);
  if (grabs.length > 0 && (difficulty !== "easy" || rng() < 0.8)) return pick(grabs, rng);
  const safe = safeEdges(s);
  if (safe.length > 0) return pick(safe, rng);
  if (difficulty === "easy") return pick(open, rng);
  const cost = open.map((e) => ({ e, cost: giveAway(s, e) }));
  const least = Math.min(...cost.map((c) => c.cost));
  return pick(cost.filter((c) => c.cost === least).map((c) => c.e), rng);
}
