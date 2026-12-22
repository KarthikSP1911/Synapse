"use client";

import { Pause, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { StackRow } from "@/features/skills/lib/stack";

/**
 * The one game screen used by every skill and MindSprint: a slim header, the question on a faint grid,
 * the answer box and the number pad. Nothing else is allowed on it.
 * The question area is a size container: on a short screen the number pad leaves it little height, and the
 * questions below shrink to fit it (`cqh`) instead of spilling over the header and the answer box. It never gets less than
 * 7.5rem: the answer box and the keys get shorter on short screens (`dvh`) to leave it that much.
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
      <div className="relative flex min-h-[7.5rem] flex-[5] flex-col items-center justify-center [container-type:size]">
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
  // `--q` is the size the screen width allows; the height left for the question can make it smaller (each row is 1.25em tall).
  const size = widest <= 3 ? "[--q:3.75rem] sm:[--q:4.5rem]" : widest <= 5 ? "[--q:3rem] sm:[--q:3.75rem]" : "[--q:2.25rem] sm:[--q:3rem]";
  return (
    <div
      data-timer-clear
      className={cn("grid grid-cols-[auto_auto] gap-x-4 gap-y-1 font-sans font-bold tabular-nums leading-tight", size)}
      style={{ fontSize: `max(1.5rem, min(var(--q), calc((100cqh - 1rem) / ${(rows.length * 1.3).toFixed(2)})))` }}
      aria-label={rows.map((r) => `${r.op ?? ""} ${r.value}`).join(" ")}>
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
  // `--q` is the size the screen width allows; a short question area can make it smaller (long text may take a few lines).
  const long = text.length > 22;
  const size =
    text.length <= 9
      ? "font-sans font-bold tabular-nums leading-tight [--q:3.75rem] sm:[--q:4.5rem]"
      : !long
        ? "font-sans font-bold tabular-nums leading-tight [--q:2.25rem] sm:[--q:3rem]"
        : "text-balance font-medium leading-snug [--q:1.5rem] sm:[--q:1.875rem]";
  return (
    <p data-timer-clear className={cn("max-w-2xl text-center", size)} style={{ fontSize: `max(1.25rem, min(var(--q), ${long ? "22cqh" : "60cqh"}))` }}>
      {text}
    </p>
  );
}
