"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accentStyle } from "@/components/common/accent-tile";
import { highlightedSide, resultHeadline, type ResultOutcome } from "@/features/games/shared/lib/result";
import type { AccentId } from "@/lib/accent";
import { cn } from "@/lib/utils";
import { usePhoneBack } from "@/components/common/use-phone-back";

/** Confetti pieces: fixed positions, delays and colours, so the render is the same every time (no randomness in render). */
const PIECES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  delay: ((i * 53) % 90) / 100,
  duration: 1.6 + ((i * 37) % 14) / 10,
  drift: ((i * 17) % 41) - 20,
  spin: 180 + ((i * 71) % 540),
  tone: i % 4,
}));

function Confetti() {
  return (
    <div className="win-confetti" aria-hidden>
      {PIECES.map((p, i) => (
        <span key={i} data-tone={p.tone} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s`, "--drift": `${p.drift}vw`, "--spin": `${p.spin}deg` } as React.CSSProperties} />
      ))}
    </div>
  );
}

/**
 * True once `active` has stayed true for `ms`, so a game's last move can be seen before its result screen takes over.
 * Turns false the moment `active` does (a new game hides the result straight away).
 */
export function useShowAfter(active: boolean, ms = 900): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(active), active ? ms : 0);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return active && shown;
}

interface Figure {
  label: string;
  value: ReactNode;
}

/**
 * The full-screen end of a game: a huge outlined headline (You won, You lost, or the game's own words) with a tilted
 * tag naming the game, the score, and two ways on: Back and Play again. A two-player game shows `sides` (you, then
 * the opponent); a solo game shows up to three `stats`. Anything passed as `children` (the game's analysis) follows
 * below the hero, with a cue to scroll to it. The headline's colour follows the outcome; confetti falls on a win.
 */
export function GameResultHero({
  game,
  outcome,
  title,
  sides,
  stats,
  note,
  onBack,
  onPlayAgain,
  backLabel = "Back",
  playLabel = "Play again",
  detailsLabel = "Match analysis",
  children,
}: {
  game: { name: string; accent: AccentId };
  outcome: ResultOutcome;
  title?: string;
  sides?: [Figure, Figure];
  stats?: Figure[];
  /** One line under the score, such as a new record. */
  note?: ReactNode;
  onBack: () => void;
  onPlayAgain: () => void;
  backLabel?: string;
  playLabel?: string;
  detailsLabel?: string;
  children?: ReactNode;
}) {
  const id = useId();
  // The phone's back does what the Back button under the result does.
  usePhoneBack(onBack);
  const headline = resultHeadline(outcome, title);
  const lit = highlightedSide(outcome);

  return (
    <>
      <section aria-labelledby={`${id}-title`} data-outcome={outcome} className="result-hero relative isolate flex flex-col overflow-hidden" style={accentStyle(game.accent)}>
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 -z-10" />
        {outcome === "won" && <Confetti />}

        <div className="container flex max-w-xl flex-1 flex-col items-center justify-center gap-10 py-8 text-center">
          <div className="relative">
            <h1 id={`${id}-title`} className={cn("result-title result-outline font-display uppercase leading-[0.85] tracking-wide", headline.length > 8 ? "text-[clamp(3.5rem,17vw,7rem)]" : "text-[clamp(4.5rem,25vw,9rem)]")}>
              {headline}
            </h1>
            <span className="result-tag absolute left-1/2 top-1/2 whitespace-nowrap rounded-full bg-[var(--accent)] px-3 py-1 font-label text-[11px] font-bold uppercase tracking-wider text-neutral-900 shadow-pop">
              {game.name}
            </span>
          </div>

          {sides && (
            <div className="result-rise grid w-full grid-cols-[1fr_auto_1fr] items-start gap-3">
              {sides.map((side, i) => (
                <div key={side.label} className={cn("row-start-1 flex min-w-0 flex-col items-center gap-3", i === 0 ? "col-start-1" : "col-start-3")}>
                  <span className={cn("font-display text-7xl leading-none tabular-nums sm:text-8xl", lit === i ? "result-ink" : "text-muted-foreground")}>{side.value}</span>
                  <span className="max-w-full truncate rounded-md bg-secondary px-2.5 py-1 font-label text-xs font-semibold">{side.label}</span>
                </div>
              ))}
              <span aria-hidden className="col-start-2 row-start-1 self-center font-display text-3xl text-muted-foreground">
                –
              </span>
            </div>
          )}

          {stats && stats.length > 0 && (
            <dl className="result-rise grid w-full gap-3" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse items-center gap-1.5">
                  <dt className="font-label text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{stat.label}</dt>
                  <dd className="font-display text-5xl leading-none tabular-nums sm:text-6xl">{stat.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {note && <div className="result-rise w-full">{note}</div>}
        </div>

        <div className="result-rise container max-w-xl space-y-4 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <Button size="xl" variant="outline" className="px-4" onClick={onBack}>
              <ArrowLeft /> {backLabel}
            </Button>
            <Button size="xl" className="px-4" onClick={onPlayAgain} autoFocus>
              <RotateCcw /> {playLabel}
            </Button>
          </div>
          {children && (
            <a href={`#${id}-details`} className="mx-auto flex w-fit flex-col items-center gap-1 rounded-md px-2 py-1 font-label text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
              <ChevronDown className="size-4 motion-safe:animate-bounce" aria-hidden />
              {detailsLabel}
            </a>
          )}
        </div>
      </section>
      {children && (
        <div id={`${id}-details`} className="scroll-mt-4">
          {children}
        </div>
      )}
    </>
  );
}
