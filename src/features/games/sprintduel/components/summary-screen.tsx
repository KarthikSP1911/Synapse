"use client";

import { useMemo } from "react";
import { Page } from "@/components/layout/page-header";
import { GameResultHero } from "@/features/games/shared/components/result-hero";
import { SessionAnalysis } from "@/features/analysis/components/session-analysis";
import { analyseSprintDuel } from "@/features/analysis/lib/sprintduel";
import type { AnswerRecord } from "@/features/games/sprintduel/lib/engine";
import type { PastTime } from "@/features/games/sprintduel/lib/storage";
import { lengthLabel } from "@/features/games/sprintduel/components/setup-screen";
import { cn } from "@/lib/utils";

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export interface SprintResult {
  seconds: number;
  records: AnswerRecord[];
  levelIndex: number;
  ratingBefore: number;
  ratingAfter: number;
  /** The score expected at the starting rating. */
  expected: number;
  newBest: boolean;
  best: number;
  /** Right answers from earlier matches, for the speed grades. */
  past: PastTime[];
}

/** The end of a sprint: score, accuracy and rating change, then the same match analysis the practice sessions get. */
export function SummaryScreen({ result, onReplay, onNewSetup }: { result: SprintResult; onReplay: () => void; onNewSetup: () => void }) {
  const { records, ratingBefore, ratingAfter } = result;
  const answered = records.filter((r) => !r.skipped);
  const wrong = records.reduce((n, r) => n + r.wrong, 0);
  const skips = records.length - answered.length;
  const tries = answered.length + wrong;
  const accuracy = tries > 0 ? Math.round((answered.length * 100) / tries) : 0;
  const delta = ratingAfter - ratingBefore;
  const average = answered.length > 0 ? answered.reduce((n, r) => n + r.ms, 0) / answered.length : null;
  const analysis = useMemo(() => analyseSprintDuel(records, result.past), [records, result.past]);

  return (
    <GameResultHero
      game={{ name: "Sprint Duel", accent: "sprintduel" }}
      outcome={result.newBest || delta > 0 ? "won" : "done"}
      title={result.newBest ? "New best" : delta > 0 ? "Rating up" : "Well played"}
      stats={[
        { label: "Correct", value: answered.length },
        { label: "Accuracy", value: `${accuracy}%` },
        { label: "Rating", value: <span className={cn(delta > 0 ? "text-brand" : delta < 0 ? "text-destructive" : undefined)}>{`${delta > 0 ? "+" : ""}${delta}`}</span> },
      ]}
      note={
        <p className="text-sm text-muted-foreground">
          Rating {ratingBefore} → {ratingAfter} · expected about {Math.round(result.expected)} at level {result.levelIndex} · best {result.best} in {lengthLabel(result.seconds)}
        </p>
      }
      onBack={onNewSetup}
      onPlayAgain={onReplay}
    >
      <Page narrow tight>
        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">No questions answered.</p>
        ) : (
          <SessionAnalysis
            analysis={analysis}
            practiceHref="/games/sprintduel"
            header={
              <>
                <h2 className="text-base font-semibold">Match analysis</h2>
                <div className="flex items-center justify-between gap-3 pb-1">
                  <span className="text-sm font-medium">You</span>
                  <p className="font-display text-4xl leading-none tracking-wide tabular-nums">
                    <span className="text-success">{answered.length}</span>
                    <span className="text-muted-foreground"> / {records.length}</span>
                  </p>
                  <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-2 text-right font-mono text-xs tabular-nums">
                    <dt className="text-muted-foreground">Wrong</dt>
                    <dd className="font-semibold">{wrong}</dd>
                    <dt className="text-muted-foreground">Skipped</dt>
                    <dd className="font-semibold">{skips}</dd>
                    <dt className="text-muted-foreground">Avg</dt>
                    <dd className="font-semibold">{average === null ? "—" : secs(average)}</dd>
                  </dl>
                </div>
              </>
            }
          />
        )}
      </Page>
    </GameResultHero>
  );
}
