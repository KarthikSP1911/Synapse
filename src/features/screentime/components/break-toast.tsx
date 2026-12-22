"use client";

import { useEffect, useState } from "react";
import { Coffee, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { onBreakDue } from "@/features/screentime/lib/runtime";

/** Long enough to be read after a game, short enough not to linger. */
const SHOW_MS = 20_000;

/**
 * The break reminder: a quiet note at the top edge when a game or drill ends after the chosen stretch of continuous
 * play (Settings > Screen time). It never interrupts a game, never takes focus, and closes on its own.
 */
export function BreakToast() {
  const [playedMin, setPlayedMin] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onBreakDue((ms) => {
      setPlayedMin(Math.round(ms / 60_000));
      clearTimeout(timer);
      timer = setTimeout(() => setPlayedMin(null), SHOW_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+3rem)]">
      {playedMin !== null && (
        <div
          className={cn(
            "pointer-events-auto flex max-w-sm items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-card-foreground shadow-pop",
            "animate-in fade-in slide-in-from-top-2 duration-200 motion-reduce:animate-none"
          )}
        >
          <Coffee className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-semibold">Time for a short break?</span>{" "}
            <span className="text-muted-foreground">You&apos;ve played for {playedMin} minutes in a row. Rest your eyes for a minute.</span>
          </p>
          <button type="button" onClick={() => setPlayedMin(null)} aria-label="Dismiss" className="-m-1 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
