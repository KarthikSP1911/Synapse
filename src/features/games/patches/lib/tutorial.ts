import type { Lesson, PracticeStep, Slide } from "@/features/games/shared/lib/tutorial";
import { commitPatch, isComplete, newGame, puzzleFor } from "./game";
import { giveHint } from "./hints";
import { patchesOf, solvePuzzle } from "./solver";
import type { GameState, Patch } from "./types";

/**
 * The Patches tutorial: four slides, then five practice steps on two small fixed boards. Every practice step asks for a patch that
 * the game's own hints would point at (the same logic, without the coin charge), so what is taught is what the hints teach.
 * Nothing here is saved or scored; the states are throwaway.
 */

/** Clues with a size, a shape and none: five patches that each have one place to go, then a square only one clue can reach. */
export const PUZZLE_BASICS = "4x4;1:3,2:2w,6:4s,8:4t,14,15:1";
/** Needs a "what if": a clue whose placements are tried one by one. */
export const PUZZLE_WHAT_IF = "4x4;0:4s,3:2,6:2t,8,14:2,15";

/** The clue owning each cell of the one solution. */
function ownerOf(text: string): number[] {
  const found = solvePuzzle(puzzleFor(text), { limit: 1 }).first;
  if (!found) throw new Error(`The Patches tutorial board ${text} has no solution.`);
  return found;
}

const fresh = (text: string): GameState => newGame({ difficulty: "easy", puzzle: text, solution: ownerOf(text) }, "tutorial", 0);

/** The solution's patch of every clue. */
export const solutionPatches = (text: string): Patch[] => patchesOf(ownerOf(text), puzzleFor(text).clues);

/** A game with the solution's patches for these clues already drawn. */
export function placed(text: string, clues: readonly number[]): GameState {
  const patches = solutionPatches(text);
  return clues.reduce((state, clue) => commitPatch(state, patches[clue].cells, 0).state, fresh(text));
}

export interface Forced {
  clue: number;
  /** "clue": it has one place left. "cell": a square only it can reach. "look": it takes trying its placements. */
  kind: "clue" | "cell" | "look";
  text: string;
  cells: number[];
}

/** The order the hints would walk through a board, placing the right patch each time. */
export function forcedSequence(text: string): Forced[] {
  const patches = solutionPatches(text);
  const out: Forced[] = [];
  let state = fresh(text);
  for (let guard = 0; guard < 12 && !isComplete(state); guard++) {
    const hinted = giveHint({ ...state, hint: null }).hint;
    if (!hinted) break;
    out.push({ clue: hinted.clue, kind: hinted.text.startsWith("The cell") ? "cell" : hinted.text.startsWith("The clue") ? "clue" : "look", text: hinted.text, cells: hinted.cells });
    state = commitPatch({ ...state, hint: null }, patches[hinted.clue].cells, 0).state;
  }
  return out;
}

const sameCells = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && [...a].sort((x, y) => x - y).every((cell, i) => cell === [...b].sort((x, y) => x - y)[i]);

/** A practice step that asks for the patch of the idx-th clue the hints would point at. */
function drawStep(text: string, index: number, copy: { id: string; title: string; technique: string; extra?: string; why: string }): PracticeStep<GameState> {
  const sequence = forcedSequence(text);
  const item = sequence[index];
  if (!item) throw new Error(`The Patches tutorial board ${text} has no step ${index}.`);
  const before = sequence.slice(0, index).map((s) => s.clue);
  const target = solutionPatches(text)[item.clue].cells;
  return {
    id: copy.id,
    title: copy.title,
    technique: copy.technique,
    instruction: `${item.text} Draw its patch: press on one corner and drag to the opposite corner.${copy.extra ? ` ${copy.extra}` : ""}`,
    highlight: { units: [], cells: item.cells },
    start: placed(text, before),
    isDone: (state) => state.patches.some((p) => p.clue === item.clue && sameCells(p.cells, target)),
    explain: (state) => {
      const wrong = giveHint({ ...state, hint: null }).hint;
      return wrong?.kind === "wrong" ? wrong.text : null;
    },
    reveal: placed(text, [...before, item.clue]),
    why: copy.why,
  };
}

export const PATCHES_SLIDES: Slide[] = [
  { title: "Divide the board into patches", body: "Cut the whole board into patches, groups of squares that touch. Every square belongs to exactly one patch.", picture: "goal" },
  { title: "One clue in every patch", body: "Each patch holds exactly one clue and no more. The clue tells you how big its patch is and what shape it has.", picture: "clues" },
  { title: "Read the clue", body: "A number is the patch's size in squares. A letter is its shape: s square, w wide, t tall. A clue with no number only says the patch is a rectangle.", picture: "clues" },
  { title: "Drag to draw a patch", body: "Press on one corner and drag to the opposite corner. Tap a patch to erase it, or draw over it to replace it. A patch of the wrong size or shape is dashed.", picture: "partial" },
];

export function patchesLesson(): Lesson<GameState> {
  const basics = forcedSequence(PUZZLE_BASICS);
  const clues = puzzleFor(PUZZLE_BASICS).clues;
  const shaped = basics.findIndex((s, i) => i > 0 && clues[s.clue].shape !== null);
  const cell = basics.findIndex((s) => s.kind === "cell");
  const look = forcedSequence(PUZZLE_WHAT_IF).findIndex((s) => s.kind === "look");

  const practice: PracticeStep<GameState>[] = [
    drawStep(PUZZLE_BASICS, 0, {
      id: "one-place",
      title: "A clue with one place to go",
      technique: "only one place",
      why: "When a clue has only one way to be placed, you can draw it straight away. Placing it often leaves another clue with only one way too.",
    }),
    drawStep(PUZZLE_BASICS, shaped, {
      id: "shape",
      title: "Respect the shape",
      technique: "size and shape",
      extra: "Check the clue's number and letter: the patch must have exactly that size and shape.",
      why: "The number fixes the size and the letter fixes the proportions, which usually leaves very few places for the patch.",
    }),
    drawStep(PUZZLE_BASICS, cell, {
      id: "only-reach",
      title: "A square only one clue can reach",
      technique: "unreachable squares",
      why: "Every square must belong to some patch. If only one clue can reach a square, that clue's patch has to take it.",
    }),
    drawStep(PUZZLE_WHAT_IF, look, {
      id: "what-if",
      title: "Try the placements",
      technique: "what if",
      why: "When nothing is forced, try each way to place a clue and see which ones leave another clue with no room. The ones that fail are out.",
    }),
    {
      id: "solve",
      title: "Finish the board",
      instruction: "Complete this board. Start with any clue that has one place to go, and use the squares only one clue can reach.",
      start: placed(PUZZLE_WHAT_IF, [forcedSequence(PUZZLE_WHAT_IF)[0].clue]),
      isDone: (state) => isComplete(state),
      explain: (state) => {
        const wrong = giveHint({ ...state, hint: null }).hint;
        return wrong?.kind === "wrong" ? wrong.text : null;
      },
      reveal: placed(PUZZLE_WHAT_IF, forcedSequence(PUZZLE_WHAT_IF).map((s) => s.clue)),
      why: "Solved. Bigger boards need the same ideas, applied one clue at a time.",
    },
  ];
  return { slides: PATCHES_SLIDES, practice };
}

/** What a slide's picture shows. */
export function patchesPicture(picture: string): GameState {
  switch (picture) {
    case "clues":
      return fresh(PUZZLE_BASICS);
    case "partial":
      return placed(PUZZLE_BASICS, forcedSequence(PUZZLE_BASICS).slice(0, 2).map((s) => s.clue));
    default:
      return placed(
        PUZZLE_BASICS,
        puzzleFor(PUZZLE_BASICS).clues.map((_, i) => i)
      );
  }
}
