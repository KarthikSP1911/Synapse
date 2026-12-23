"use client";

import { BackLink } from "@/components/common/back-link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Page } from "@/components/layout/page-header";
import { RecordBanner, SaveStatus, type SaveState } from "@/features/games/shared/components/result-parts";
import { GameResultHero } from "@/features/games/shared/components/result-hero";
import { formatTime, scoreGame } from "@/features/games/sudoku/lib/scoring";
import { DIFFICULTY_LABEL, type SessionData } from "@/features/games/sudoku/lib/types";
import { cn } from "@/lib/utils";

/** The end-of-game screen: what happened, how the points add up, and where to go next. */
export function ResultScreen({
  data,
  previousBestMs,
  saveState,
  onReplay,
  onChangeDifficulty,
}: {
  data: SessionData;
  /** Fastest solve at this difficulty before this game, or null. */
  previousBestMs: number | null;
  saveState: SaveState;
  onReplay: () => void;
  onChangeDifficulty: () => void;
}) {
  const score = scoreGame(data);
  const newBest = data.completed && (previousBestMs === null || data.elapsedMs < previousBestMs);
  const label = DIFFICULTY_LABEL[data.difficulty];

  return (
    <GameResultHero
      game={{ name: "Sudoku", accent: "sudoku" }}
      outcome={data.completed ? "won" : "done"}
      title={data.completed ? undefined : "Revealed"}
      stats={[
        { label: "Time", value: formatTime(data.elapsedMs) },
        { label: "Score", value: data.completed ? score.total.toLocaleString() : "—" },
        { label: "Mistakes", value: data.mistakes },
      ]}
      note={
        newBest ? (
          <RecordBanner>{previousBestMs === null ? `First ${label.toLowerCase()} puzzle solved.` : `New best time, ${formatTime(previousBestMs - data.elapsedMs)} faster.`}</RecordBanner>
        ) : (
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label} · {!data.completed ? "not counted as solved" : data.hintsUsed === 0 ? "solved on your own" : `${data.hintsUsed} ${data.hintsUsed === 1 ? "hint" : "hints"}`}
          </p>
        )
      }
      onBack={onChangeDifficulty}
      onPlayAgain={onReplay}
      detailsLabel={data.completed ? "Score breakdown" : "Details"}
    >
    <Page narrow>
      {data.completed && (
        <section aria-labelledby="sdk-score-heading" className="rounded-2xl bg-card p-5 shadow-card">
          <h2 id="sdk-score-heading" className="text-[15px] font-semibold tracking-tight">
            How the score adds up
          </h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{label} puzzle</dt>
              <dd className="font-mono tabular-nums">{score.base.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Time bonus</dt>
              <dd className="font-mono tabular-nums text-success">+{score.timeBonus.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Mistakes</dt>
              <dd className="font-mono tabular-nums">−{score.mistakePenalty.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Hints</dt>
              <dd className="font-mono tabular-nums">−{score.hintPenalty.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-border pt-2 font-semibold">
              <dt>Total</dt>
              <dd className="font-mono tabular-nums">{score.total.toLocaleString()}</dd>
            </div>
          </dl>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/#games" className={cn(buttonVariants({ variant: "ghost" }), "-ml-3")}>
          <ArrowLeft /> Back to Games
        </BackLink>
        <SaveStatus state={saveState} noun="game" />
      </div>
    </Page>
    </GameResultHero>
  );
}
