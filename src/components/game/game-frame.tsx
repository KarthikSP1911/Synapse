"use client";

import { Pause, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { StackRow } from "@/features/skills/lib/stack";

/**
 * The one game screen used by every skill and MindSprint: a slim header, the question on a faint grid,
 * the answer box and the number pad. Nothing else is allowed on it.
 */
export function GameFrame({
  label,
  header,
  question,
  answer,
  keypad,
}: {
  label: string;
  header: React.ReactNode;
  question: React.ReactNode;
  answer: React.ReactNode;
  keypad?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-background" aria-label={label}>
      {header}
      <div className="relative flex min-h-0 flex-[5] flex-col items-center justify-center">
        <div aria-hidden className="bg-grid absolute inset-0 opacity-70" />
        <div className="relative flex w-full flex-col items-center justify-center px-4">{question}</div>
      </div>
      <div className="flex flex-col items-center justify-end gap-2 px-6 pb-3 pt-2">{answer}</div>
      {keypad}
    </div>
  );
}

export function GameHeader({
  onQuit,
  timer,
  timerLow = false,
  sub,
  soundOn,
  onSoundChange,
  onPause,
  pauseDisabled,
}: {
  onQuit: () => void;
  /** The main clock, e.g. "0:48". */
  timer?: string | null;
  timerLow?: boolean;
  /** A small line under the clock, e.g. "3 / 20". */
  sub?: string | null;
  soundOn: boolean;
  onSoundChange: (next: boolean) => void;
  onPause?: () => void;
  pauseDisabled?: boolean;
}) {
  return (
    <header data-timer-clear="soft" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
      <div className="flex justify-start">
        <Button variant="ghost" size="icon-sm" aria-label="Quit" onClick={onQuit}>
          <X />
        </Button>
      </div>
      <div className="flex min-h-12 flex-col items-center justify-center gap-1">
        {timer && (
          <span
            role="timer"
            aria-label="Time left"
            className={cn(
              "rounded-xl border bg-card px-5 py-1.5 font-sans text-2xl font-bold tabular-nums",
              timerLow ? "border-destructive/50 text-destructive" : "border-border text-foreground"
            )}
          >
            {timer}
          </span>
        )}
        {sub && <span className="font-label text-xs font-semibold tabular-nums text-muted-foreground">{sub}</span>}
      </div>
      <div className="flex items-center justify-end gap-1">
        {onPause && (
          <Button variant="ghost" size="icon-sm" aria-label="Pause (Escape)" onClick={onPause} disabled={pauseDisabled}>
            <Pause />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label={soundOn ? "Mute sound" : "Turn sound on"} aria-pressed={soundOn} onClick={() => onSoundChange(!soundOn)}>
          {soundOn ? <Volume2 /> : <VolumeX />}
        </Button>
      </div>
    </header>
  );
}

/** Operands in a column, right-aligned by place value with the operator on the left. */
export function StackedQuestion({ rows }: { rows: StackRow[] }) {
  const widest = Math.max(...rows.map((r) => r.value.length));
  const size = widest <= 3 ? "text-6xl sm:text-7xl" : widest <= 5 ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl";
  return (
    <div data-timer-clear className={cn("grid grid-cols-[auto_auto] gap-x-4 gap-y-1 font-sans font-bold tabular-nums leading-tight", size)} aria-label={rows.map((r) => `${r.op ?? ""} ${r.value}`).join(" ")}>
      {rows.map((row, i) => (
        <div key={i} className="contents" aria-hidden>
          <span className="text-left text-muted-foreground">{row.op ?? ""}</span>
          <span className="text-right">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/** A single centred line for questions that are not plain column arithmetic. */
export function TextQuestion({ text }: { text: string }) {
  const size =
    text.length <= 9
      ? "font-sans text-6xl font-bold tabular-nums sm:text-7xl"
      : text.length <= 22
        ? "font-sans text-4xl font-bold tabular-nums sm:text-5xl"
        : "text-balance text-2xl font-medium leading-snug sm:text-3xl";
  return (
    <p data-timer-clear className={cn("max-w-2xl text-center", size)}>
      {text}
    </p>
  );
}
