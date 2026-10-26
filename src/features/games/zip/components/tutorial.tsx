"use client";

import { useMemo, useState } from "react";
import { LessonPlayer, type SetState } from "@/features/games/shared/components/tutorial/lesson-player";
import type { PracticeStep } from "@/features/games/shared/lib/tutorial";
import { Board } from "@/features/games/zip/components/board";
import { beginStroke, dragTo, endStroke, refusal, rulesFor } from "@/features/games/zip/lib/game";
import { zipLesson, zipPicture } from "@/features/games/zip/lib/tutorial";
import type { GameState, Hint } from "@/features/games/zip/lib/types";

const noop = () => {};

const pointer = (cells: readonly number[]): Hint => ({ kind: "next", cells: [...cells], text: "" });

/** A slide's picture: a real board that cannot be touched. */
function Picture({ picture }: { picture: string }) {
  const state = zipPicture(picture);
  return (
    <div className="pointer-events-none" aria-hidden>
      <Board rules={rulesFor(state.puzzle)} path={state.path} hint={null} covered={false} won={false} onBegin={noop} onDrag={noop} onEnd={noop} />
    </div>
  );
}

function Practice({ step, state, setState }: { step: PracticeStep<GameState>; state: GameState; setState: SetState<GameState> }) {
  const [notice, setNotice] = useState("");
  const rules = useMemo(() => rulesFor(state.puzzle), [state.puzzle]);
  const done = step.isDone(state);

  // The new state comes from the updater, so several moves of one fast drag chain correctly; the message is worked out from what is on screen.
  const begin = (cell: number) => {
    const attempt = beginStroke(state, cell, Date.now());
    setNotice(attempt.refused ? refusal(state, attempt.refused) : "");
    setState((s) => beginStroke(s, cell, Date.now()).state);
  };
  const drag = (cell: number) => {
    const attempt = dragTo(state, cell, Date.now());
    if (attempt.refused) setNotice(refusal(state, attempt.refused));
    setState((s) => dragTo(s, cell, Date.now()).state);
  };

  return (
    <div className="space-y-2">
      <Board
        rules={rules}
        path={state.path}
        hint={!done && step.highlight ? pointer(step.highlight.cells) : null}
        covered={false}
        won={false}
        onBegin={begin}
        onDrag={drag}
        onEnd={() => setState((s) => endStroke(s))}
      />
      <p role="status" className="min-h-5 text-center text-xs text-muted-foreground">
        {notice}
      </p>
    </div>
  );
}

/** The Zip tutorial: illustrated slides, then practice on small boards. Nothing it does is saved or paid. */
export default function ZipTutorial({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const lesson = useMemo(() => zipLesson(), []);
  return (
    <LessonPlayer
      name="Zip"
      accent="zip"
      lesson={lesson}
      renderPicture={(picture) => <Picture picture={picture} />}
      renderBoard={(step, state, setState) => <Practice key={step.id} step={step} state={state} setState={setState} />}
      onDone={onDone}
      onSkip={onSkip}
    />
  );
}
