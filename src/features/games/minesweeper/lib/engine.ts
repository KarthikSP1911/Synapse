/** Minesweeper rules as pure functions. Boards are flat arrays, row by row; every function returns a new state. */

export type Level = "beginner" | "intermediate" | "expert";
export const LEVELS: readonly Level[] = ["beginner", "intermediate", "expert"];

export interface LevelConfig {
  rows: number;
  cols: number;
  mines: number;
  label: string;
}

export const LEVEL_CONFIG: Record<Level, LevelConfig> = {
  beginner: { rows: 9, cols: 9, mines: 10, label: "Beginner" },
  intermediate: { rows: 16, cols: 16, mines: 40, label: "Intermediate" },
  // 30 rows by 16 columns: the usual 16 x 30 board turned upright so it fits a phone's width.
  expert: { rows: 30, cols: 16, mines: 99, label: "Expert" },
};

export interface Cell {
  mine: boolean;
  /** Mines in the 8 neighbouring cells. */
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
}

/** `ready`: nothing tapped yet, no mines placed. */
export type Status = "ready" | "playing" | "won" | "lost";

export interface Game {
  level: Level;
  rows: number;
  cols: number;
  mines: number;
  cells: Cell[];
  status: Status;
  /** The mine that was tapped when the game was lost. */
  exploded: number | null;
}

export type Rng = () => number;

/** A small seeded generator (mulberry32), so tests can build the same board every time. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newGame(level: Level): Game {
  const { rows, cols, mines } = LEVEL_CONFIG[level];
  const cells: Cell[] = Array.from({ length: rows * cols }, () => ({ mine: false, adjacent: 0, revealed: false, flagged: false }));
  return { level, rows, cols, mines, cells, status: "ready", exploded: null };
}

export function neighbours(game: Pick<Game, "rows" | "cols">, index: number): number[] {
  const r = Math.floor(index / game.cols);
  const c = index % game.cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < game.rows && nc >= 0 && nc < game.cols) out.push(nr * game.cols + nc);
    }
  }
  return out;
}

/** Places the mines anywhere except the first tapped cell and its neighbours, and counts each cell's neighbours. */
function placeMines(game: Game, safe: number, rng: Rng): Game {
  const banned = new Set([safe, ...neighbours(game, safe)]);
  let pool = game.cells.map((_, i) => i).filter((i) => !banned.has(i));
  // A board too small to keep the whole neighbourhood clear (not one of the levels) still keeps the tapped cell safe.
  if (pool.length < game.mines) pool = game.cells.map((_, i) => i).filter((i) => i !== safe);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const mineSet = new Set(pool.slice(0, game.mines));
  const cells = game.cells.map((cell, i) => ({ ...cell, mine: mineSet.has(i) }));
  const withCounts = cells.map((cell, i) => ({ ...cell, adjacent: neighbours(game, i).filter((n) => cells[n].mine).length }));
  return { ...game, cells: withCounts };
}

/** Reveals `start` and everything that opens up from it (cells with no neighbouring mines). Flagged cells stay shut. */
function floodReveal(game: Game, start: number): Game {
  const cells = game.cells.map((c) => ({ ...c }));
  const stack = [start];
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const cell = cells[i];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    if (cell.adjacent === 0 && !cell.mine) for (const n of neighbours(game, i)) if (!cells[n].revealed) stack.push(n);
  }
  return { ...game, cells };
}

function settle(game: Game): Game {
  const won = game.cells.every((c) => c.mine || c.revealed);
  return won ? { ...game, status: "won", cells: game.cells.map((c) => (c.mine ? { ...c, flagged: true } : c)) } : game;
}

/** Opens a cell. The first one is always safe and starts the game. Opening a mine loses; opening the last safe cell wins. */
export function reveal(game: Game, index: number, rng: Rng = Math.random): Game {
  if (game.status === "won" || game.status === "lost") return game;
  const cell = game.cells[index];
  if (!cell || cell.revealed || cell.flagged) return game;
  let g = game;
  if (g.status === "ready") g = { ...placeMines(g, index, rng), status: "playing" };
  if (g.cells[index].mine) return lose(g, index);
  return settle(floodReveal(g, index));
}

function lose(game: Game, exploded: number): Game {
  return { ...game, status: "lost", exploded, cells: game.cells.map((c) => (c.mine && !c.flagged ? { ...c, revealed: true } : c)) };
}

export function toggleFlag(game: Game, index: number): Game {
  if (game.status !== "playing" && game.status !== "ready") return game;
  const cell = game.cells[index];
  if (!cell || cell.revealed) return game;
  // A flag can be placed before the first tap; it does not start the game.
  return { ...game, cells: game.cells.map((c, i) => (i === index ? { ...c, flagged: !c.flagged } : c)) };
}

/**
 * Tapping a number whose flags match it opens every other neighbour at once. A wrong flag makes that a loss, as in the original.
 */
export function chord(game: Game, index: number): Game {
  if (game.status !== "playing") return game;
  const cell = game.cells[index];
  if (!cell || !cell.revealed || cell.adjacent === 0) return game;
  const around = neighbours(game, index);
  if (around.filter((n) => game.cells[n].flagged).length !== cell.adjacent) return game;
  let g = game;
  for (const n of around) {
    if (g.cells[n].flagged || g.cells[n].revealed) continue;
    if (g.cells[n].mine) return lose(g, n);
    g = floodReveal(g, n);
  }
  return settle(g);
}

export const flagsLeft = (game: Game): number => game.mines - game.cells.filter((c) => c.flagged).length;
