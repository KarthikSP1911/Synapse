import type { Lesson, PracticeStep, Slide } from "@/features/games/shared/lib/tutorial";
import { hintStep } from "./deduce";
import { checkBoard, isComplete, newGame, queensOn, setCell } from "./game";
import { neighbors8, parseRegions } from "./grid";
import { describeConflict, startHint, unitName } from "./hints";
import { CROSS, EMPTY, QUEEN, type GameState, type Mark } from "./types";

/**
 * The Queens tutorial: four slides, then seven practice steps on three small fixed boards (5 x 5, one solution each). Every
 * technique step is built from the solver in deduce.ts, so what the tutorial teaches is exactly what the game's hints use.
 * Nothing here is saved or scored; the states are throwaway.
 */

interface Board {
  regions: string;
  solution: string;
}

/** Singles only: a gentle first board. */
export const BOARD_BASIC: Board = { regions: "1100011000442224444344444", solution: "30241" };
/** A single, then a region that lies inside one row (confine). */
export const BOARD_CONFINE: Board = { regions: "1000213222333223332233334", solution: "20314" };
/** A single, then a cell where a queen would leave a region with nowhere to go (wipeout). */
export const BOARD_WIPEOUT: Board = { regions: "0221122211422134443344443", solution: "03142" };

const fresh = (board: Board): GameState => newGame({ difficulty: "easy", ...board }, "tutorial", 0);

/** A state with the given marks on it. */
function marked(board: Board, marks: readonly (readonly [number, Mark])[]): GameState {
  return marks.reduce((state, [index, mark]) => setCell(state, index, mark as typeof EMPTY | typeof CROSS | typeof QUEEN, 0), fresh(board));
}

const solved = (board: Board): GameState =>
  marked(
    board,
    Array.from(board.solution, (col, row) => [row * board.solution.length + Number(col), QUEEN] as const)
  );

const regionsOf = (board: Board) => parseRegions(board.regions) as { n: number; reg: number[] };

/** Everything a queen on `cell` rules out: its row, column, region and the squares touching it (not the cell itself). */
export function ruledOutBy(board: Board, cell: number): number[] {
  const { n, reg } = regionsOf(board);
  const out = new Set<number>(neighbors8(cell, n));
  for (let i = 0; i < n * n; i++) {
    if (Math.floor(i / n) === Math.floor(cell / n) || i % n === cell % n || reg[i] === reg[cell]) out.add(i);
  }
  out.delete(cell);
  return [...out].sort((a, b) => a - b);
}

const crossedAll = (state: GameState, cells: readonly number[]): boolean => cells.every((i) => state.cells[i] === CROSS);
const left = (state: GameState, cells: readonly number[]): number => cells.filter((i) => state.cells[i] !== CROSS).length;

/** The queens the solver would have placed when it first reaches a step of this technique, and that step. */
export function firstStepOf(board: Board, technique: "single" | "confine" | "wipeout"): { queens: number[]; eliminate: number[]; place: number | null } | null {
  const parsed = regionsOf(board);
  const queens: number[] = [];
  for (let guard = 0; guard < parsed.n; guard++) {
    const found = hintStep(parsed, queens);
    if (!found) return null;
    if (found.step.technique === technique) return { queens: [...queens], eliminate: found.step.eliminate, place: found.step.place };
    if (found.queen === null) return null;
    queens.push(found.queen);
  }
  return null;
}

/** A practice step that asks for a technique's cross-outs, starting from the position where the solver first needs it. */
function crossOutStep(board: Board, technique: "confine" | "wipeout", copy: { id: string; title: string; why: string }): PracticeStep<GameState> {
  const first = firstStepOf(board, technique);
  if (!first) throw new Error(`The ${technique} tutorial board has no ${technique} step.`);
  const marks: (readonly [number, Mark])[] = [
    ...first.queens.map((q) => [q, QUEEN] as const),
    ...first.queens.flatMap((q) => ruledOutBy(board, q).map((i) => [i, CROSS] as const)),
  ];
  const start = marked(board, marks);
  const hint = startHint(regionsOf(board), start.cells, board.solution);
  const target = hint.eliminate;
  return {
    id: copy.id,
    title: copy.title,
    technique,
    instruction: `${hint.text} Cross out the highlighted squares.`,
    highlight: { units: hint.units, cells: target },
    start,
    isDone: (state) => crossedAll(state, target),
    explain: (state) =>
      target.some((i) => state.cells[i] === QUEEN)
        ? "A queen can't go there. Tap it again to clear it, then cross it out instead."
        : left(state, target) < target.length
          ? `${left(state, target)} left to cross out.`
          : null,
    reveal: marked(board, [...marks, ...target.map((i) => [i, CROSS] as const)]),
    why: `Those squares can never hold a queen, so they are crossed out. Crossing out as you reason keeps the board honest.`,
  };
}

const singleStart = firstStepOf(BOARD_CONFINE, "single");
const singleCell = singleStart?.place ?? 0;

export const QUEENS_SLIDES: Slide[] = [
  { title: "Put one queen in every row, column and colour", body: "The board is split into coloured regions. Each row, each column and each region needs exactly one queen.", picture: "goal" },
  { title: "Queens may not touch", body: "No two queens can be next to each other, not even diagonally. Rules broken are marked in red.", picture: "touch" },
  { title: "Tap to cycle, drag to cross out", body: "Tap a square once to cross it out, again for a queen, and a third time to clear it. Drag across empty squares to cross out many at once.", picture: "marks" },
  { title: "Think, don't guess", body: "Every puzzle here has exactly one solution and can be solved by logic. Next you will practise the same reasoning the hints use.", picture: "logic" },
];

export function queensLesson(): Lesson<GameState> {
  const basic = BOARD_BASIC;
  const confine = BOARD_CONFINE;
  const singleName = unitName(`g${regionsOf(confine).reg[singleCell]}`);
  const ruled = ruledOutBy(confine, singleCell);

  const practice: PracticeStep<GameState>[] = [
    {
      id: "place",
      title: "Place a queen",
      instruction: "Tap a square twice: the first tap crosses it out, the second places a queen. Put one queen anywhere.",
      start: fresh(basic),
      isDone: (state) => queensOn(state.cells).length >= 1,
      explain: () => null,
      reveal: marked(basic, [[3, QUEEN]]),
      why: "That is all there is to placing. A third tap would clear the square again.",
    },
    {
      id: "clash",
      title: "Spot the clash",
      instruction: "These two queens touch, so both are marked in red. Remove one of them by tapping it until it clears.",
      highlight: { units: [], cells: [3, 9] },
      start: marked(basic, [[3, QUEEN], [9, QUEEN]]),
      isDone: (state) => checkBoard(state).conflicts.length === 0,
      explain: (state) => {
        const conflict = checkBoard(state).conflicts[0];
        return conflict ? describeConflict(conflict, regionsOf(basic)) : null;
      },
      reveal: marked(basic, [[3, QUEEN]]),
      why: "Touching queens always break the rules, whichever way they touch.",
    },
    {
      id: "single",
      title: "A region with one square",
      technique: "single",
      instruction: `${singleName[0].toUpperCase()}${singleName.slice(1)} is a single square, so its queen can only go there. Place it.`,
      highlight: { units: [`g${regionsOf(confine).reg[singleCell]}`], cells: [singleCell] },
      start: fresh(confine),
      isDone: (state) => state.cells[singleCell] === QUEEN,
      explain: (state) => (queensOn(state.cells).some((i) => i !== singleCell) ? "Not there. Look for the region with only one square." : null),
      reveal: marked(confine, [[singleCell, QUEEN]]),
      why: "When a row, column or region has only one place left, the queen must be there. This is the \"single\".",
    },
    {
      id: "rule-out",
      title: "Cross out what a queen rules out",
      instruction: "A queen rules out its whole row, column and region, and every square touching it. Cross all of those out. Dragging across empty squares is quickest.",
      highlight: { units: [], cells: ruled },
      start: marked(confine, [[singleCell, QUEEN]]),
      isDone: (state) => crossedAll(state, ruled),
      explain: (state) => (left(state, ruled) < ruled.length ? `${left(state, ruled)} left to cross out.` : null),
      reveal: marked(confine, [[singleCell, QUEEN], ...ruled.map((i) => [i, CROSS] as const)]),
      why: "With those squares crossed out, you can see at a glance what is still possible.",
    },
    crossOutStep(confine, "confine", {
      id: "confine",
      title: "A region inside one row",
      why: "If every possible square of a region sits in one row or column, that row or column's queen must come from that region. Nothing else in it can hold one. This is \"confine\".",
    }),
    crossOutStep(BOARD_WIPEOUT, "wipeout", {
      id: "wipeout",
      title: "What if a queen went here?",
      why: "Trying a queen on a square and seeing a region run out of places proves the square is wrong. This \"what if\" check is the \"wipeout\".",
    }),
    {
      id: "solve",
      title: "Solve it yourself",
      instruction: "Finish this board. Look for a single first, cross out what each queen rules out, and keep going.",
      start: fresh(basic),
      isDone: (state) => isComplete(state),
      explain: (state) => {
        const conflict = checkBoard(state).conflicts[0];
        return conflict ? describeConflict(conflict, regionsOf(basic)) : null;
      },
      reveal: solved(basic),
      why: "Solved. Every board in the game works like this one, just bigger and needing deeper reasoning.",
    },
  ];
  return { slides: QUEENS_SLIDES, practice };
}

/** What a slide's picture shows: a board, its marks, and the rows, columns or regions to point at. */
export function queensPicture(picture: string): { regions: string; cells: Mark[]; units: string[] } {
  const draw = (board: Board, state: GameState, units: string[] = []) => ({ regions: board.regions, cells: state.cells, units });
  switch (picture) {
    case "touch":
      return draw(BOARD_BASIC, marked(BOARD_BASIC, [[3, QUEEN], [9, QUEEN]]));
    case "marks":
      return draw(BOARD_BASIC, marked(BOARD_BASIC, [[3, QUEEN], ...ruledOutBy(BOARD_BASIC, 3).map((i) => [i, CROSS] as const)]));
    case "logic":
      return draw(BOARD_CONFINE, marked(BOARD_CONFINE, [[singleCell, QUEEN], ...ruledOutBy(BOARD_CONFINE, singleCell).map((i) => [i, CROSS] as const)]), ["r3", "g3"]);
    default:
      return draw(BOARD_BASIC, solved(BOARD_BASIC));
  }
}
