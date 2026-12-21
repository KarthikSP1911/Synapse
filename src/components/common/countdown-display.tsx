import { cn } from "@/lib/utils";
import { COUNTDOWN_FROM } from "@/lib/timeline";

export type CountdownStep = { kind: "count"; value: number } | { kind: "go" };

/**
 * The 3, 2, 1, GO shown before a round starts, in the site's look: the condensed display font in lime, a ring that
 * pulses out on every tick and one pip per second left. Every game with a countdown uses it, so they all match.
 * `size="sm"` is for a small stage such as the N-Back board.
 */
export function CountdownDisplay({
  step,
  label = "Get ready",
  total = COUNTDOWN_FROM,
  size = "lg",
}: {
  step: CountdownStep;
  label?: string;
  /** Where the count started, for the row of pips. */
  total?: number;
  size?: "lg" | "sm";
}) {
  const small = size === "sm";
  if (step.kind === "go") {
    return (
      <div className="relative grid place-items-center">
        <span aria-hidden className="cd-ring absolute size-40 rounded-full border-4 border-brand" />
        <p
          className={cn(
            "cd-go rounded-2xl bg-brand font-display font-normal uppercase leading-none tracking-wide text-brand-foreground shadow-[0_0_48px_color-mix(in_oklab,var(--brand)_45%,transparent)]",
            small ? "px-6 py-3 text-6xl" : "px-10 py-5 text-8xl sm:text-9xl"
          )}
        >
          Go!
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">{label}</p>
      <div className="relative grid place-items-center">
        <span key={`ring-${step.value}`} aria-hidden className={cn("cd-ring absolute rounded-full border-4 border-brand", small ? "size-28" : "size-56 sm:size-72")} />
        <p
          key={step.value}
          className={cn(
            "cd-num font-display font-normal leading-none text-brand tabular-nums [text-shadow:0_0_40px_color-mix(in_oklab,var(--brand)_40%,transparent)]",
            small ? "text-8xl" : "text-[10rem] sm:text-[15rem]"
          )}
        >
          {step.value}
        </p>
      </div>
      <div className="flex gap-2" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1.5 w-8 rounded-full transition-colors duration-200", i < step.value ? "bg-brand" : "bg-secondary")} />
        ))}
      </div>
    </div>
  );
}
