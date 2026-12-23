"use client";

import { BackLink } from "@/components/common/back-link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Page } from "@/components/layout/page-header";
import { RecordBanner, SaveStatus, type SaveState } from "@/features/games/shared/components/result-parts";
import { GameResultHero } from "@/features/games/shared/components/result-hero";
import { DIFFICULTY_LABEL, formatTime, type ScoreBreakdown } from "@/features/games/shared/lib/puzzle-session";
import type { PuzzleRecord } from "@/features/games/shared/lib/puzzle-stats";
import type { AccentId } from "@/lib/accent";
import { cn } from "@/lib/utils";

/** The end-of-game screen for Queens, Zip and Patches: what happened, how the points add up, and where to go next. */
export function PuzzleResultScreen({
  accent,
  name,
  noun,
  data,
  score,
  previousBestMs,
  previousBestScore,
  saveState,
  onReplay,
  onChangeDifficulty,
}: {
  accent: AccentId;
  name: string;
  noun: string;
  data: PuzzleRecord;
  score: ScoreBreakdown;
  /** Fastest solve at this difficulty before this game, or null. */
  previousBestMs: number | null;
  /** Best score at this difficulty before this game (0 for none). */
  previousBestScore: number;
  saveState: SaveState;
  onReplay: () => void;
  onChangeDifficulty: () => void;
}) {
  const label = DIFFICULTY_LABEL[data.difficulty];
  const newBestTime = previousBestMs === null || data.elapsedMs < previousBestMs;
  const newBestScore = score.total > previousBestScore;
  const id = `${accent}-score-heading`;

  return (
    <GameResultHero
      game={{ name, accent }}
      outcome="won"
      stats={[
        { label: "Time", value: formatTime(data.elapsedMs) },
        { label: "Score", value: score.total.toLocaleString() },
        { label: "Hints", value: data.hintsUsed },
      ]}
      note={
        newBestTime || newBestScore ? (
          <RecordBanner>
            {previousBestMs === null
              ? `First ${label.toLowerCase()} ${noun} solved.`
              : newBestTime
                ? `New best time, ${formatTime(previousBestMs - data.elapsedMs)} faster.`
                : `New best score, ${(score.total - previousBestScore).toLocaleString()} points more.`}
          </RecordBanner>
        ) : (
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label} · {data.hintsUsed === 0 ? "solved on your own" : "solved with help"}
          </p>
        )
      }
      onBack={onChangeDifficulty}
      onPlayAgain={onReplay}
      detailsLabel="Score breakdown"
    >
    <Page narrow>

      <section aria-labelledby={id} className="rounded-2xl bg-card p-5 shadow-card">
        <h2 id={id} className="text-[15px] font-semibold tracking-tight">
          How the score adds up
        </h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">
              {label} {noun}
            </dt>
            <dd className="font-mono tabular-nums">{score.base.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Time bonus</dt>
            <dd className="font-mono tabular-nums text-success">+{score.timeBonus.toLocaleString()}</dd>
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
