"use client";

import { useMemo } from "react";
import { LessonPlayer, type SetState } from "@/features/games/shared/components/tutorial/lesson-player";
import type { PracticeStep } from "@/features/games/shared/lib/tutorial";
import { Board } from "@/features/games/queens/components/board";
import { checkBoard, markCells, setCell, tapCell } from "@/features/games/queens/lib/game";
import { conflictingQueens, parseRegions, regionCells } from "@/features/games/queens/lib/grid";
import { queensLesson, queensPicture } from "@/features/games/queens/lib/tutorial";
import type { GameState, Hint } from "@/features/games/queens/lib/types";

const noop = () => {};

/** The cells of the rows, columns and regions (by unit id) a step points at. */
function unitCells(regions: readonly number[], n: number, units: readonly string[]): Set<number> {
  const set = new Set<number>();
  const groups = regionCells(regions, n);
  for (const id of units) {
    const index = Number(id.slice(1));
    if (id[0] === "r") for (let c = 0; c < n; c++) set.add(index * n + c);
    else if (id[0] === "c") for (let r = 0; r < n; r++) set.add(r * n + index);
    else for (const cell of groups[index] ?? []) set.add(cell);
  }
  return set;
}

function pointer(cells: readonly number[], units: readonly string[]): Hint {
  return { kind: "cells", units: [...units], cells: [...cells], eliminate: [], queen: null, text: "" };
}

/** A slide's picture: a real board that cannot be touched. */
function Picture({ picture }: { picture: string }) {
  const { regions, cells, units } = queensPicture(picture);
  const board = parseRegions(regions);
  if (!board) return null;
  const shown = unitCells(board.reg, board.n, units);
  const conflicts = conflictingQueens(checkBoard({ cells, size: board.n, regions }).conflicts);
  return (
    <div className="pointer-events-none" aria-hidden>
      <Board size={board.n} regions={board.reg} cells={cells} conflicts={conflicts} hint={null} hintUnitCells={shown} covered={false} won={false} onTap={noop} onSet={noop} onMark={noop} />
    </div>
  );
}

function Practice({ step, state, setState }: { step: PracticeStep<GameState>; state: GameState; setState: SetState<GameState> }) {
  const board = useMemo(() => parseRegions(state.regions), [state.regions]);
  if (!board) return null;
  const highlight = step.highlight;
  const hint = highlight ? pointer(highlight.cells, highlight.units) : null;
  const conflicts = conflictingQueens(checkBoard(state).conflicts);
  return (
    <Board
      size={board.n}
      regions={board.reg}
      cells={state.cells}
      conflicts={conflicts}
      hint={step.isDone(state) ? null : hint}
      hintUnitCells={step.isDone(state) ? new Set() : unitCells(board.reg, board.n, highlight?.units ?? [])}
      covered={false}
      won={false}
      onTap={(index) => setState((s) => tapCell(s, index, Date.now()))}
      onSet={(index, mark) => setState((s) => setCell(s, index, mark, Date.now()))}
      onMark={(indices, to) => setState((s) => markCells(s, indices, to, Date.now()))}
    />
  );
}

/** The Queens tutorial: illustrated slides, then practice on small boards. Nothing it does is saved or paid. */
export default function QueensTutorial({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const lesson = useMemo(() => queensLesson(), []);
  return (
    <LessonPlayer
      name="Queens"
      accent="queens"
      lesson={lesson}
      renderPicture={(picture) => <Picture picture={picture} />}
      renderBoard={(step, state, setState) => <Practice step={step} state={state} setState={setState} />}
      onDone={onDone}
      onSkip={onSkip}
    />
  );
}
