"use client";

import { GameResultHero } from "@/features/games/shared/components/result-hero";
import { ABILITIES, ABILITY_LABEL } from "@/features/games/abilityduel/lib/config";
import type { MatchResult, RoundRecord } from "@/features/games/abilityduel/lib/engine";
import type { DuelStats } from "@/features/games/abilityduel/lib/storage";
import { cn } from "@/lib/utils";

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function SummaryScreen({ result, records, stats, onReplay, onNewSetup }: { result: MatchResult; records: RoundRecord[]; stats: DuelStats | null; onReplay: () => void; onNewSetup: () => void }) {
  const you = records.filter((r) => r.winner === "player").length;
  const bot = records.filter((r) => r.winner === "bot").length;
  const mine = records.filter((r) => r.winner === "player");
  const average = mine.length > 0 ? mine.reduce((n, r) => n + r.ms, 0) / mine.length : null;
  const wrong = records.reduce((n, r) => n + r.wrong, 0);
  const byAbility = ABILITIES.map((a) => ({ a, asked: records.filter((r) => r.question.ability === a), won: records.filter((r) => r.question.ability === a && r.winner === "player") })).filter((x) => x.asked.length > 0);

  return (
    <GameResultHero
      game={{ name: "Ability Duel", accent: "abilityduel" }}
      outcome={result === "player" ? "won" : result === "bot" ? "lost" : "draw"}
      sides={[
        { label: "You", value: you },
        { label: "Opponent", value: bot },
      ]}
      note={
        <p className="text-sm text-muted-foreground">
          {average !== null ? `Average winning answer ${secs(average)}` : "No rounds won"} · {wrong > 0 ? `${wrong} wrong` : "no wrong answers"}
          {stats ? ` · win streak ${stats.streak}` : ""}
        </p>
      }
      onBack={onNewSetup}
      onPlayAgain={onReplay}
      detailsLabel="Round by round"
    >
    <div className="container max-w-2xl space-y-6 py-4 sm:py-6">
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

    </div>
    </GameResultHero>
  );
}
