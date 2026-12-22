"use client";

import { PresetRow, SetupLayout, StartButton, type PresetOption } from "@/components/setup/setup-layout";
import type { MatchSeconds } from "@/features/games/sprintduel/lib/engine";
import { LEVELS, levelFor } from "@/features/games/sprintduel/lib/questions";
import type { SprintStats } from "@/features/games/sprintduel/lib/storage";

const LENGTH_OPTIONS: readonly PresetOption<"60" | "120" | "180">[] = [
  { id: "60", label: "1 min" },
  { id: "120", label: "2 min" },
  { id: "180", label: "3 min" },
];

export const lengthLabel = (seconds: number) => `${seconds / 60} min`;

/** Only the match length is chosen: the level always follows the rating. */
export function SetupScreen({
  seconds,
  rating,
  stats,
  onSeconds,
  onStart,
}: {
  seconds: MatchSeconds;
  rating: number;
  stats: SprintStats | null;
  onSeconds: (seconds: MatchSeconds) => void;
  onStart: () => void;
}) {
  const level = levelFor(rating);
  const best = stats?.best[seconds];
  const next = LEVELS.find((l) => l.from > rating);

  return (
    <SetupLayout
      quick={<PresetRow label="Match length" options={LENGTH_OPTIONS} value={String(seconds) as "60" | "120" | "180"} onChange={(id) => onSeconds(Number(id) as MatchSeconds)} />}
      summary={
        <>
          A {lengthLabel(seconds)} sprint at <strong>level {level.index}</strong>: {level.summary}, mixed with subtraction and division. Your rating is{" "}
          <strong className="tabular-nums">{rating}</strong>
          {next ? `; level ${next.index} starts at ${next.from}` : ""}.{best !== undefined ? ` Best: ${best} in ${lengthLabel(seconds)}.` : ""}
        </>
      }
      help={
        <>
          <p>Answer as many questions as you can before the clock runs out. A right answer moves on by itself; a wrong one is cleared and you try again.</p>
          <p>The questions mix addition and subtraction (two or three numbers), multiplication and division, and their size comes from your rating.</p>
          <p>Your rating goes up when you beat the score expected at your rating and down when you fall short. Wrong answers and skips count against you.</p>
        </>
      }
      helpLabel="Sprint Duel"
      action={<StartButton label="Start sprint" onClick={onStart} />}
    />
  );
}
