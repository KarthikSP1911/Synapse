"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export type AnswerFlash = "correct" | "wrong" | null;

interface AnswerInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> {
  flash?: AnswerFlash;
  invalid?: boolean;
}

/** The big answer box under the question: a small label above, then a wide field that flashes green or red. */
export const AnswerInput = forwardRef<HTMLInputElement, AnswerInputProps>(function AnswerInput({ flash = null, invalid, ...props }, ref) {
  return (
    <>
      <label htmlFor="game-answer" className="font-label text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        Type out your answer
      </label>
      <input
        id="game-answer"
        ref={ref}
        type="text"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={invalid || undefined}
        {...props}
        className={cn(
          "h-[clamp(3rem,9dvh,4rem)] w-full max-w-sm rounded-2xl border bg-secondary text-center font-sans text-4xl font-bold tabular-nums outline-none transition-colors",
          "focus:border-foreground focus:ring-4 focus:ring-foreground/10",
          !flash && !invalid && "border-border",
          invalid && "border-destructive",
          flash === "correct" && "animate-pop border-success bg-success-soft text-success",
          flash === "wrong" && "animate-shake border-destructive bg-destructive-soft text-destructive"
        )}
      />
    </>
  );
});
