"use client";

import { PresetRow, SetupLayout, StartButton, type PresetOption } from "@/components/setup/setup-layout";
import type { MatchSeconds } from "@/features/games/sprintduel/lib/engine";
import { levelFor } from "@/features/games/sprintduel/lib/questions";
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

  return (
    <SetupLayout
      quick={
        <div className="space-y-4">
          <PresetRow label="Match length" options={LENGTH_OPTIONS} value={String(seconds) as "60" | "120" | "180"} onChange={(id) => onSeconds(Number(id) as MatchSeconds)} />
          {/* The rating decides the questions, so it stays in view. */}
          <p className="flex flex-wrap gap-x-3 gap-y-1 font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground tabular-nums">
            <span>
              Rating <span className="text-foreground">{rating}</span>
            </span>
            <span>
              Level <span className="text-foreground">{level.index}</span>
            </span>
            {best !== undefined && (
              <span>
                Best <span className="text-foreground">{best}</span> in {lengthLabel(seconds)}
              </span>
            )}
          </p>
        </div>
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
