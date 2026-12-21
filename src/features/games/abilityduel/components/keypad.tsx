"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

/** Number pad for a duel. Prime-factor questions also get a × key to separate the primes. */
export function DuelKeypad({ factors, disabled, onKey, onBackspace, onSubmit }: { factors: boolean; disabled: boolean; onKey: (key: string) => void; onBackspace: () => void; onSubmit: () => void }) {
  const keyClass = cn(
    "grid h-14 [@media(max-height:700px)]:h-11 place-items-center rounded-lg border border-border bg-secondary font-mono text-2xl font-semibold transition-[background-color,transform] duration-100",
    "select-none touch-manipulation active:scale-95 active:bg-accent disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  );
  const keepFocus = (e: React.PointerEvent) => e.preventDefault();
  return (
    <div role="group" aria-label="Number pad" data-timer-clear className="grid grid-cols-3 gap-2 border-t border-border bg-background px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
        <button key={k} type="button" disabled={disabled} className={keyClass} onPointerDown={keepFocus} onClick={() => onKey(k)}>
          {k}
        </button>
      ))}
      {factors ? (
        <button type="button" disabled={disabled} className={keyClass} aria-label="Times" onPointerDown={keepFocus} onClick={() => onKey("×")}>
          ×
        </button>
      ) : (
        <span aria-hidden />
      )}
      <button type="button" disabled={disabled} className={keyClass} onPointerDown={keepFocus} onClick={() => onKey("0")}>
        0
      </button>
      <button type="button" disabled={disabled} className={keyClass} aria-label="Backspace" onPointerDown={keepFocus} onClick={onBackspace}>
        <Delete className="size-6" />
      </button>
      <button type="button" disabled={disabled} className={cn(keyClass, "col-span-3 bg-brand text-brand-foreground")} onPointerDown={keepFocus} onClick={onSubmit}>
        Submit
      </button>
    </div>
  );
}
