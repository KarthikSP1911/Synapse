"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Board } from "@/features/games/nback/components/board";
import { Lives } from "@/features/games/nback/components/lives";
import { ResponseBar } from "@/features/games/nback/components/response-bar";
import { stimulusFor } from "@/features/games/nback/lib/stimuli";
import { next, nbackLesson, press, type Drill } from "@/features/games/nback/lib/tutorial";
import { LIVES, STREAM_BIT, type NBackConfig, type Trial } from "@/features/games/nback/lib/types";
import { LessonPlayer, type SetState } from "@/features/games/shared/components/tutorial/lesson-player";
import type { PracticeStep } from "@/features/games/shared/lib/tutorial";

const GRID = 3;
const STREAMS_ON: NBackConfig["streams"] = { position: true, color: false, letter: false };
const ALL_STREAMS: NBackConfig["streams"] = { position: true, color: true, letter: true };

const trial = (cell: number, color = 0, letter = 0): Trial => ({ values: { position: cell, color, letter }, matches: { position: false, color: false, letter: false } });

/** A small board with one square lit, and what to call it. */
function Thumb({ cell, label, outlined = false, streams = STREAMS_ON, color = 0, letter = 0 }: { cell: number; label: string; outlined?: boolean; streams?: NBackConfig["streams"]; color?: number; letter?: number }) {
  return (
    <figure className={cn("flex w-16 flex-col items-center gap-1 rounded-lg p-1 sm:w-20", outlined && "ring-2 ring-[var(--lesson)]")}>
      <div className="w-full">
        <Board grid={GRID} stimulus={stimulusFor(trial(cell, color, letter), { streams })} />
      </div>
      <figcaption className="text-center text-[11px] leading-tight text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

/** A slide's picture, drawn from real boards. */
function Picture({ picture }: { picture: string }) {
  switch (picture) {
    case "compare":
      return (
        <div className="flex items-start justify-center gap-2 rounded-xl bg-muted p-3" aria-hidden>
          <Thumb cell={0} label="Flash 1" />
          <Thumb cell={4} label="Flash 2" />
          <Thumb cell={0} label="Flash 3: same as 2 back. Mark it!" outlined />
        </div>
      );
    case "lives":
      return (
        <div className="grid place-items-center gap-3 rounded-xl bg-muted p-6">
          <Lives lives={LIVES - 1} flash={LIVES - 1} className="scale-125" />
          <p className="text-center text-xs text-muted-foreground">One heart lost for a wrong mark.</p>
        </div>
      );
    case "streams":
      return (
        <div className="flex items-start justify-center gap-2 rounded-xl bg-muted p-3" aria-hidden>
          <Thumb cell={2} label="Position" streams={STREAMS_ON} />
          <Thumb cell={2} label="Colour" streams={{ position: true, color: true, letter: false }} color={2} />
          <Thumb cell={2} label="Letter" streams={ALL_STREAMS} color={2} letter={2} />
        </div>
      );
    default:
      return (
        <div className="flex justify-center rounded-xl bg-muted p-3" aria-hidden>
          <div className="w-40">
            <Board grid={GRID} stimulus={stimulusFor(trial(4), { streams: STREAMS_ON })} />
          </div>
        </div>
      );
  }
}

function Practice({ step, state, setState }: { step: PracticeStep<Drill>; state: Drill; setState: SetState<Drill> }) {
  const current = state.trials[state.at];
  const done = step.isDone(state);
  const earlier = useMemo(() => {
    // The flashes before this one, nearest first, as far back as is useful (one past n).
    const reach = Math.min(state.at, state.n + 1);
    return Array.from({ length: reach }, (_, i) => state.at - 1 - i).reverse();
  }, [state.at, state.n]);

  return (
    <div className="space-y-3">
      <p className="text-center text-sm text-muted-foreground" role="status">
        {state.finished ? "Finished" : `Flash ${state.at + 1} of ${state.trials.length}`}
        {" · "}
        {state.n}-back
        {state.mistakes > 0 && ` · ${state.mistakes} ${state.mistakes === 1 ? "mistake" : "mistakes"}`}
      </p>

      {state.peek ? (
        <div className="flex min-h-24 items-start justify-center gap-1.5" aria-label="The flashes before this one">
          {earlier.map((index) => (
            <Thumb key={index} cell={state.trials[index].values.position} color={state.trials[index].values.color} streams={state.streams} label={`${state.at - index} back`} outlined={state.at - index === state.n} />
          ))}
        </div>
      ) : (
        <p className="min-h-24 text-center text-xs text-muted-foreground">From memory: the earlier flashes are hidden this time.</p>
      )}

      <div className="mx-auto w-48">
        <Board grid={GRID} stimulus={stimulusFor(current, { streams: state.streams })} />
      </div>

      <ResponseBar streams={state.streams} pressedMask={state.pressed} feedback={null} disabled={state.finished} onRespond={(stream) => setState((d) => press(d, stream))} />

      <Button className="w-full pointer-coarse:h-11" variant={done ? "outline" : "default"} onClick={() => setState((d) => next(d))} disabled={state.finished}>
        {state.at === state.trials.length - 1 ? "Judge last flash" : "Next flash"}
      </Button>
      <p className="text-center text-[11px] text-muted-foreground">Marked now: {state.pressed === 0 ? "nothing" : (["position", "color", "letter"] as const).filter((s) => state.pressed & STREAM_BIT[s]).join(" and ")}</p>
    </div>
  );
}

/** The N-Back tutorial: illustrated slides, then short drills played a flash at a time. Nothing it does is saved or paid. */
export default function NBackTutorial({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const lesson = useMemo(() => nbackLesson(), []);
  return (
    <LessonPlayer
      name="N-Back"
      accent="nback"
      lesson={lesson}
      renderPicture={(picture) => <Picture picture={picture} />}
      renderBoard={(step, state, setState) => <Practice key={step.id} step={step} state={state} setState={setState} />}
      onDone={onDone}
      onSkip={onSkip}
    />
  );
}
