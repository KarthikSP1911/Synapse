"use client";

import { GameResultHero } from "@/features/games/shared/components/result-hero";
import type { AnswerRecord } from "@/features/games/sprintduel/lib/engine";
import { KINDS, KIND_LABEL, KIND_SIGN, promptOf } from "@/features/games/sprintduel/lib/questions";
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
}

/** The end of a sprint: score, accuracy and rating change, then how each kind of question went and every answer with its time. */
export function SummaryScreen({ result, onReplay, onNewSetup }: { result: SprintResult; onReplay: () => void; onNewSetup: () => void }) {
  const { records, ratingBefore, ratingAfter } = result;
  const answered = records.filter((r) => !r.skipped);
  const wrong = records.reduce((n, r) => n + r.wrong, 0);
  const skips = records.length - answered.length;
  const tries = answered.length + wrong;
  const accuracy = tries > 0 ? Math.round((answered.length * 100) / tries) : 0;
  const delta = ratingAfter - ratingBefore;
  const average = answered.length > 0 ? answered.reduce((n, r) => n + r.ms, 0) / answered.length : null;
  const byKind = KINDS.map((k) => {
    const mine = answered.filter((r) => r.question.kind === k);
    return { k, count: mine.length, average: mine.length > 0 ? mine.reduce((n, r) => n + r.ms, 0) / mine.length : null };
  }).filter((x) => x.count > 0);
  // The slowest right answers, so the list shows where the time went.
  const slowest = [...answered].sort((a, b) => b.ms - a.ms)[0];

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
      detailsLabel="Answer by answer"
    >
      <div className="container max-w-2xl space-y-6 py-4 sm:py-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {byKind.map(({ k, count, average: avg }) => (
            <div key={k} className="rounded-xl bg-card px-4 py-3">
              <p className="font-label text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {KIND_SIGN[k]} {KIND_LABEL[k]}
              </p>
              <p className="font-mono text-lg font-semibold tabular-nums">{count}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{avg !== null ? `${secs(avg)} each` : ""}</p>
            </div>
          ))}
        </div>

        <p className="text-sm text-muted-foreground">
          {average !== null ? `Average ${secs(average)} per answer` : "No right answers"}
          {` · ${wrong} wrong`}
          {skips > 0 ? ` · ${skips} skipped` : ""}
        </p>

        {records.length > 0 && (
          <ol className="divide-y divide-border rounded-xl bg-card">
            {records.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="w-6 shrink-0 font-mono tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="truncate font-mono">{promptOf(r.question)}</span>
                  <span className="font-mono text-muted-foreground">= {r.question.answer}</span>
                </span>
                <span className={cn("shrink-0 font-medium tabular-nums", r.skipped ? "text-muted-foreground" : r === slowest ? "text-warning" : r.wrong > 0 ? "text-destructive" : "text-brand")}>
                  {r.skipped ? "Skipped" : secs(r.ms)}
                  {r.wrong > 0 ? ` · ${r.wrong} wrong` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </GameResultHero>
  );
}
