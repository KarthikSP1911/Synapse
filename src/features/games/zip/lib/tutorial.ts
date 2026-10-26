import type { Lesson, PracticeStep, Slide } from "@/features/games/shared/lib/tutorial";
import { cellCount, isAdjacent, wallKey } from "./puzzle-format";
import { isComplete, newGame, rulesFor, stepTo } from "./game";
import { solvePuzzle } from "./solver";
import type { GameState } from "./types";

/**
 * The Zip tutorial: four slides, then five practice steps on small fixed boards. Nothing here is saved or scored; the states are
 * throwaway. Every board is solvable, and the corridor squares the last step points at are computed from the board itself.
 */

/** 3 x 3, numbers on the corner, the centre and the opposite corner. */
export const PUZZLE_FIRST = "3x3;c:0,4,8;w:";
/** 4 x 4 with two walls. */
export const PUZZLE_WALLS = "4x4;c:2,8,11;w:4-5,5-9";
/** 4 x 4 with walls that leave squares with only two open sides. */
export const PUZZLE_CORRIDORS = "4x4;c:0,7,9;w:4-5,10-11";

/** A path that looks promising but cannot be finished: from the 2 it runs into the corner at the top right. */
export const TRAP_PATH = [0, 1, 4, 5, 2];

const solutionOf = (puzzle: string): number[] => {
  const found = solvePuzzle(rulesFor(puzzle).puzzle, { limit: 1 }).first;
  if (!found) throw new Error(`The Zip tutorial board ${puzzle} has no solution.`);
  return found;
};

const fresh = (puzzle: string): GameState => newGame({ difficulty: "easy", puzzle, solution: solutionOf(puzzle) }, "tutorial", 0);

/** A game with the path already drawn along `cells`. */
export function drawn(puzzle: string, cells: readonly number[]): GameState {
  return cells.reduce((state, cell) => stepTo(state, cell, 0).state, fresh(puzzle));
}

const solved = (puzzle: string): GameState => drawn(puzzle, solutionOf(puzzle));

/** Squares with exactly two open sides that are not the start or the end: the path has to pass straight through them. */
export function corridors(puzzle: string): number[] {
  const { puzzle: p, walls, numbers, last } = rulesFor(puzzle);
  const found: number[] = [];
  for (let cell = 0; cell < cellCount(p); cell++) {
    if (numbers[cell] === 1 || numbers[cell] === last) continue;
    const open = [cell - p.cols, cell + p.cols, cell - 1, cell + 1].filter((to) => to >= 0 && to < cellCount(p) && isAdjacent(cell, to, p.cols) && !walls.has(wallKey(cell, to)));
    if (open.length === 2) found.push(cell);
  }
  return found;
}

export const ZIP_SLIDES: Slide[] = [
  { title: "Draw one path through every square", body: "Start on the square marked 1 and draw a single path that covers every square exactly once.", picture: "goal" },
  { title: "Visit the numbers in order", body: "The path must reach 1, then 2, then 3 and so on. The highest number is where it ends, and it only opens once everything else is filled.", picture: "order" },
  { title: "Walls block the way", body: "The thick lines are walls. The path cannot cross them, which also tells you where it has to go.", picture: "walls" },
  { title: "Drag to draw, drag back to erase", body: "Press on the 1 and drag. To take part of the path back, drag back along it or press Undo. The path can never cross itself.", picture: "erase" },
];

export function zipLesson(): Lesson<GameState> {
  const first = PUZZLE_FIRST;
  const forced = corridors(PUZZLE_CORRIDORS);

  const practice: PracticeStep<GameState>[] = [
    {
      id: "draw",
      title: "Reach the 2",
      instruction: "Press on the square marked 1 and drag to the square marked 2, one step at a time.",
      highlight: { units: [], cells: [0, 4] },
      start: fresh(first),
      isDone: (state) => state.path.includes(4),
      explain: () => null,
      reveal: drawn(first, [0, 1, 4]),
      why: "That is how you draw: press, drag, and let go. You reached 2, so now the path heads for 3.",
    },
    {
      id: "fill",
      title: "Fill every square",
      instruction: "Now draw the whole path: start on 1, pass through 2 and end on 3, covering all nine squares.",
      start: fresh(first),
      isDone: (state) => isComplete(state),
      explain: (state) => (state.path.length > 0 && state.path.length < 9 ? `${9 - state.path.length} squares still to fill.` : null),
      reveal: solved(first),
      why: "Every square is covered once and the path ends on the last number.",
    },
    {
      id: "back-up",
      title: "Back out of a dead end",
      technique: "backtracking",
      instruction: "This path has run into the corner and cannot go on. Drag back along it, or press on an earlier square, until it ends on the 2.",
      highlight: { units: [], cells: [2] },
      start: drawn(first, TRAP_PATH),
      isDone: (state) => state.path.length <= 3,
      explain: () => null,
      reveal: drawn(first, [0, 1, 4]),
      why: "Erased. Going 1, 2 and straight on was a trap: from the 2 the path has to head the other way. Erasing costs nothing, so always try again.",
    },
    {
      id: "walls",
      title: "Let the walls guide you",
      technique: "walls",
      instruction: "Draw the path from 1 to 3. The walls close some squares off, so look for the squares that have only one way to go.",
      start: fresh(PUZZLE_WALLS),
      isDone: (state) => isComplete(state),
      explain: () => null,
      reveal: solved(PUZZLE_WALLS),
      why: "A wall takes a way out of the path, and every way it removes makes the rest of the route more certain.",
    },
    {
      id: "corridors",
      title: "Squares with two open sides",
      technique: "forced squares",
      instruction: "The marked squares have only two open sides, so the path has to come in through one and leave through the other. Use that to work out the route, then finish the path.",
      highlight: { units: [], cells: forced },
      start: fresh(PUZZLE_CORRIDORS),
      isDone: (state) => isComplete(state),
      explain: () => null,
      reveal: solved(PUZZLE_CORRIDORS),
      why: "Spotting squares where the path is forced, then chaining them together, is how bigger boards fall apart.",
    },
  ];
  return { slides: ZIP_SLIDES, practice };
}

/** What a slide's picture shows: a puzzle and the path drawn on it. */
export function zipPicture(picture: string): GameState {
  switch (picture) {
    case "order":
      return drawn(PUZZLE_FIRST, [0, 1, 4]);
    case "walls":
      return drawn(PUZZLE_WALLS, [2, 3, 7, 6]);
    case "erase":
      return drawn(PUZZLE_FIRST, TRAP_PATH);
    default:
      return solved(PUZZLE_FIRST);
  }
}
