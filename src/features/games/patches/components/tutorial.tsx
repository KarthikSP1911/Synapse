"use client";

import { useMemo, useState } from "react";
import { LessonPlayer, type SetState } from "@/features/games/shared/components/tutorial/lesson-player";
import type { PracticeStep } from "@/features/games/shared/lib/tutorial";
import { Board } from "@/features/games/patches/components/board";
import { patchColors } from "@/features/games/patches/lib/colors";
import { commitPatch, puzzleFor, removePatch } from "@/features/games/patches/lib/game";
import { patchesLesson, patchesPicture } from "@/features/games/patches/lib/tutorial";
import type { GameState, Hint } from "@/features/games/patches/lib/types";

const noop = () => {};
const none = () => null;

const pointer = (cells: readonly number[]): Hint => ({ kind: "focus", clue: -1, cells: [...cells], text: "" });

function colorsOf(state: GameState) {
  const puzzle = puzzleFor(state.puzzle);
  return patchColors(state.solution, puzzle.clues.length, puzzle.rows, puzzle.cols);
}

/** A slide's picture: a real board that cannot be touched. */
function Picture({ picture }: { picture: string }) {
  const state = patchesPicture(picture);
  return (
    <div className="pointer-events-none" aria-hidden>
      <Board puzzle={puzzleFor(state.puzzle)} patches={state.patches} colors={colorsOf(state)} hint={null} dead={null} covered={false} won={false} soft onCommit={none} onRemove={noop} onNotice={noop} />
    </div>
  );
}

function Practice({ step, state, setState }: { step: PracticeStep<GameState>; state: GameState; setState: SetState<GameState> }) {
  const [notice, setNotice] = useState("");
  const puzzle = useMemo(() => puzzleFor(state.puzzle), [state.puzzle]);
  const colors = useMemo(() => colorsOf(state), [state]);
  const done = step.isDone(state);

  return (
    <div className="space-y-2">
      <Board
        puzzle={puzzle}
        patches={state.patches}
        colors={colors}
        hint={!done && step.highlight ? pointer(step.highlight.cells) : null}
        dead={null}
        covered={false}
        won={false}
        soft={false}
        onCommit={(cells) => {
          // The rules decide here, on what is on screen; the updater then applies the same move to the latest state.
          const attempt = commitPatch(state, cells, Date.now());
          if (attempt.refused === null) setState((s) => commitPatch(s, cells, Date.now()).state);
          return attempt.refused;
        }}
        onRemove={(clue) => setState((s) => removePatch(s, clue, Date.now()))}
        onNotice={setNotice}
      />
      <p role="status" className="min-h-5 text-center text-xs text-muted-foreground">
        {notice}
      </p>
    </div>
  );
}

/** The Patches tutorial: illustrated slides, then practice on small boards. Nothing it does is saved or paid. */
export default function PatchesTutorial({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const lesson = useMemo(() => patchesLesson(), []);
  return (
    <LessonPlayer
      name="Patches"
      accent="patches"
      lesson={lesson}
      renderPicture={(picture) => <Picture picture={picture} />}
      renderBoard={(step, state, setState) => <Practice key={step.id} step={step} state={state} setState={setState} />}
      onDone={onDone}
      onSkip={onSkip}
    />
  );
}
