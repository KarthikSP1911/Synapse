"use client";

import { Button } from "@/components/ui/button";
import { ABILITIES, ABILITY_LABEL } from "@/features/games/abilityduel/lib/config";
import type { MatchResult, RoundRecord } from "@/features/games/abilityduel/lib/engine";
import type { DuelStats } from "@/features/games/abilityduel/lib/storage";
import { cn } from "@/lib/utils";

const HEADLINE: Record<MatchResult, string> = { player: "You win", bot: "The opponent wins", draw: "Draw" };
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function SummaryScreen({ result, records, stats, onReplay, onNewSetup }: { result: MatchResult; records: RoundRecord[]; stats: DuelStats | null; onReplay: () => void; onNewSetup: () => void }) {
  const you = records.filter((r) => r.winner === "player").length;
  const bot = records.filter((r) => r.winner === "bot").length;
  const mine = records.filter((r) => r.winner === "player");
  const average = mine.length > 0 ? mine.reduce((n, r) => n + r.ms, 0) / mine.length : null;
  const wrong = records.reduce((n, r) => n + r.wrong, 0);
  const byAbility = ABILITIES.map((a) => ({ a, asked: records.filter((r) => r.question.ability === a), won: records.filter((r) => r.question.ability === a && r.winner === "player") })).filter((x) => x.asked.length > 0);

  return (
    <div className="container max-w-2xl space-y-6 py-4 sm:py-6">
      <div className="text-center">
        <p className="font-label text-xs font-semibold uppercase tracking-widest text-muted-foreground">Ability Duel</p>
        <h1 className={cn("mt-1 font-display text-5xl uppercase tracking-wide", result === "player" ? "text-brand" : result === "bot" ? "text-destructive" : "")}>{HEADLINE[result]}</h1>
        <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">
          {you} <span className="text-muted-foreground">–</span> {bot}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {average !== null ? `Your average winning answer: ${secs(average)}. ` : "You did not win a round. "}
          {wrong > 0 ? `${wrong} wrong ${wrong === 1 ? "answer" : "answers"}.` : "No wrong answers."}
        </p>
        {stats && (
          <p className="mt-1 text-sm text-muted-foreground">
            {stats.won} won of {stats.played} played · win streak {stats.streak} (best {stats.bestStreak})
          </p>
        )}
      </div>

      {byAbility.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {byAbility.map(({ a, asked, won }) => (
            <div key={a} className="rounded-xl bg-card px-4 py-3">
              <p className="font-label text-xs font-bold uppercase tracking-wider text-muted-foreground">{ABILITY_LABEL[a]}</p>
              <p className="font-mono text-lg font-semibold tabular-nums">
                {won.length} / {asked.length} <span className="text-sm font-normal text-muted-foreground">won</span>
              </p>
            </div>
          ))}
        </div>
      )}

      <ol className="divide-y divide-border rounded-xl bg-card">
        {records.map((r, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="font-mono tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="truncate font-mono">{r.question.prompt}</span>
              <span className="font-mono text-muted-foreground">= {r.question.answerText}</span>
            </span>
            <span className={cn("shrink-0 font-medium", r.winner === "player" ? "text-brand" : r.winner === "bot" ? "text-destructive" : "text-muted-foreground")}>
              {r.winner === "player" ? `You · ${secs(r.ms)}` : r.winner === "bot" ? "Opponent" : "No one"}
            </span>
          </li>
        ))}
      </ol>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button size="xl" onClick={onReplay}>
          Play again
        </Button>
        <Button size="xl" variant="outline" onClick={onNewSetup}>
          Change settings
        </Button>
      </div>
    </div>
  );
}
