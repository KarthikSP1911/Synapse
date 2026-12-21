"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Page } from "@/components/layout/page-header";
import { RecordBanner, SaveStatus, type SaveState } from "@/features/games/shared/components/result-parts";
import { GameResultHero } from "@/features/games/shared/components/result-hero";
import { formatSeconds } from "@/features/games/shared/lib/format";
import { LevelBadge } from "@/features/games/mindsprint/components/level-badge";
import { RoundResult, VerdictLabel, shownAnswer } from "@/features/games/mindsprint/components/round-result";
import { displayNumber } from "@/features/games/mindsprint/lib/arithmetic";
import { scoreSession } from "@/features/games/mindsprint/lib/scoring";
import type { PlayedRound, SessionData } from "@/features/games/mindsprint/lib/types";
import { ResultReveal } from "@/features/analysis/components/result-reveal";
import { SessionAnalysis } from "@/features/analysis/components/session-analysis";
import { analyseMindsprint } from "@/features/analysis/lib/mindsprint";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { loadHistory } from "@/features/games/mindsprint/lib/storage";

/** The end-of-session screen: totals, then every round with its working. */
export function SummaryScreen({
  data,
  previousBest,
  saveState,
  onReplay,
  onNewSetup,
}: {
  data: SessionData;
  /** The best score before this session, to say when it is beaten. */
  previousBest: number;
  saveState: SaveState;
  onReplay: () => void;
  onNewSetup: () => void;
}) {
  const scored = scoreSession(data.rounds);
  const newBest = scored.score > 0 && scored.score > previousBest;

  // The player's earlier correct response times set the solve-quality cut-offs. They live in this browser, so they are read after mount.
  const store = useLocalStore();
  const [past, setPast] = useState<PlayedRound[]>([]);
  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(
      () => setPast(loadHistory(store).filter((s) => s.clientId !== data.clientId).flatMap((s) => s.rounds)),
      0
    );
    return () => clearTimeout(timer);
  }, [store, data.clientId]);
  const analysis = useMemo(() => analyseMindsprint(data.rounds, past), [data.rounds, past]);

  return (
    <ResultReveal id={`mindsprint:${data.clientId}`}>
    <GameResultHero
      game={{ name: "MindSprint", accent: "mindsprint" }}
      outcome={newBest ? "won" : "done"}
      title={newBest ? "New best" : "Well played"}
      stats={[
        { label: "Correct", value: `${scored.correct}/${scored.total}` },
        { label: "Points", value: scored.score.toLocaleString() },
        { label: "Accuracy", value: `${scored.accuracy}%` },
      ]}
      note={newBest && previousBest > 0 ? <RecordBanner>Up from {previousBest.toLocaleString()}.</RecordBanner> : undefined}
      onBack={onNewSetup}
      onPlayAgain={onReplay}
    >
    <Page narrow tight>
      <SessionAnalysis
        analysis={analysis}
        practiceHref="/games/mindsprint"
        header={
          <>
            <h2 className="text-base font-semibold">Match analysis</h2>
            <div className="flex items-center justify-between gap-3 pb-1">
              <span className="text-sm font-medium">You</span>
              <p className="font-display text-4xl leading-none tracking-wide tabular-nums">
                <span className="text-success">{scored.correct}</span>
                <span className="text-muted-foreground"> / {scored.total}</span>
              </p>
              <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-2 text-right font-mono text-xs tabular-nums">
                <dt className="text-muted-foreground">Accuracy</dt>
                <dd className="font-semibold">{scored.accuracy}%</dd>
                <dt className="text-muted-foreground">Points</dt>
                <dd className="font-semibold">{scored.score.toLocaleString()}</dd>
                <dt className="text-muted-foreground">Avg</dt>
                <dd className="font-semibold">{scored.averageResponseMs === 0 ? "—" : formatSeconds(scored.averageResponseMs)}</dd>
              </dl>
            </div>
          </>
        }
      />

      <section aria-labelledby="ms-rounds-heading" className="space-y-3">
        <h2 id="ms-rounds-heading" className="text-lg font-semibold tracking-tight">
          Round by round
        </h2>
        <ul className="space-y-2">
          {data.rounds.map((round, index) => {
            const outcome = scored.rounds[index];
            return (
              <li key={index} className="rounded-2xl bg-card shadow-card">
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary font-mono text-xs font-semibold tabular-nums">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <VerdictLabel outcome={outcome} />
                        <LevelBadge config={round.config} />
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-xs tabular-nums text-muted-foreground">
                        You: {shownAnswer(round, outcome)} · Answer: {displayNumber(outcome.correctAnswer)}
                      </span>
                    </span>
                    <span className={cn("font-mono text-sm font-semibold tabular-nums", outcome.correct ? "text-success" : "text-muted-foreground")}>+{outcome.points}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="border-t border-border p-4">
                    <RoundResult round={round} outcome={outcome} />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <SaveStatus state={saveState} noun="session" className="text-center" />
    </Page>
    </GameResultHero>
    </ResultReveal>
  );
}
