"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ACCENT, type AccentId } from "@/lib/accent";
import { canAdvance, pageAt, pageCount, type Lesson, type PracticeStep } from "@/features/games/shared/lib/tutorial";
import { useScrollLock } from "@/components/layout/use-play-focus";

export type SetState<S> = (next: S | ((state: S) => S)) => void;

/**
 * Plays a tutorial `Lesson`: the slides one by one, then the practice steps on the game's own board. The game supplies how to draw
 * a slide's picture and how to draw and drive the board; this component owns the order, the coach text and the buttons. It keeps
 * its state in memory only, so leaving it (or finishing it) saves nothing and pays nothing. "Skip" is always there, and the
 * lesson can be opened again from the game's setup screen.
 *
 * It is a full-screen view: it covers the app's chrome and the page behind it cannot scroll. Only on a screen too
 * small for a page does the lesson itself scroll, and that scroll never carries over to the page.
 */
export function LessonPlayer<S>({
  name,
  accent,
  lesson,
  renderPicture,
  renderBoard,
  onDone,
  onSkip,
}: {
  name: string;
  accent: AccentId;
  lesson: Lesson<S>;
  renderPicture: (picture: string) => ReactNode;
  renderBoard: (step: PracticeStep<S>, state: S, setState: SetState<S>) => ReactNode;
  onDone: () => void;
  onSkip: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [states, setStates] = useState<Record<string, S>>({});
  useScrollLock();

  const total = pageCount(lesson);
  const page = pageAt(lesson, index);
  const step = page?.kind === "practice" ? page.step : null;
  const state = step ? (states[step.id] ?? step.start) : null;

  const setStepState: SetState<S> = (next) => {
    if (!step) return;
    setStates((all) => {
      const current = all[step.id] ?? step.start;
      return { ...all, [step.id]: typeof next === "function" ? (next as (state: S) => S)(current) : next };
    });
  };

  if (!page) return null;
  const done = step !== null && state !== null && step.isDone(state);
  const allowed = state === null || step === null ? true : canAdvance({ kind: "practice", step, index }, state);
  const last = index === total - 1;
  const feedback = step && state && !done ? step.explain(state) : null;
  const style = { "--lesson": ACCENT[accent] } as CSSProperties;

  const next = () => (last ? onDone() : setIndex(index + 1));

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-background" style={style}>
    <div className="container flex min-h-full flex-col gap-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-4 sm:pt-4">
      <header className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold tracking-tight" style={{ color: "var(--lesson)" }}>
          {name} · How to play
        </p>
        <Button variant="ghost" size="sm" className="-mr-2 pointer-coarse:h-11" onClick={onSkip}>
          Skip <X />
        </Button>
      </header>

      <div role="progressbar" aria-label="Tutorial progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full bg-secondary transition-colors", i <= index && "bg-[var(--lesson)]")} />
        ))}
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-8">
        {page.kind === "slide" ? (
          <>
            <div className="mx-auto w-full max-w-sm">{renderPicture(page.slide.picture)}</div>
            <section className="space-y-2" aria-live="polite">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Step {index + 1} of {total}
              </p>
              <h1 className="text-xl font-semibold tracking-tight">{page.slide.title}</h1>
              <p className="text-sm text-muted-foreground sm:text-base">{page.slide.body}</p>
            </section>
          </>
        ) : (
          <>
            <div className="mx-auto w-full max-w-sm">{state !== null && renderBoard(page.step, state, setStepState)}</div>
            <section className="space-y-3" aria-live="polite">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Practice {index - lesson.slides.length + 1} of {lesson.practice.length}
                {page.step.technique && (
                  <span className="ml-2 rounded-full border border-border px-2 py-0.5 normal-case tracking-normal" style={{ color: "var(--lesson)" }}>
                    {page.step.technique}
                  </span>
                )}
              </p>
              <h1 className="text-xl font-semibold tracking-tight">{page.step.title}</h1>
              <p className="text-sm text-muted-foreground sm:text-base">{page.step.instruction}</p>
              {done ? (
                <p role="status" className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  <span>{page.step.why}</span>
                </p>
              ) : (
                feedback && (
                  <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground">
                    {feedback}
                  </p>
                )
              )}
              {!done && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="pointer-coarse:h-11" onClick={() => setStepState(page.step.reveal)}>
                    <Eye /> Show me
                  </Button>
                  <Button variant="ghost" size="sm" className="pointer-coarse:h-11" onClick={() => setStepState(page.step.start)}>
                    <RotateCcw /> Start over
                  </Button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 border-t border-border pt-4">
        <Button variant="outline" className="pointer-coarse:h-11" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          <ArrowLeft /> Back
        </Button>
        <Button className="pointer-coarse:h-11" onClick={next} disabled={!allowed} autoFocus={page.kind === "slide"}>
          {last ? "Finish" : "Next"} {!last && <ArrowRight />}
        </Button>
      </footer>
    </div>
    </div>
  );
}
