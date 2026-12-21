import { cn } from "@/lib/utils";

/**
 * The Synapse symbol: a glowing node with two branches that end in smaller nodes, a synapse. It is drawn in
 * `currentColor`, which is the brand colour unless a caller sets another. The app icons (`app/icon.png`,
 * `app/apple-icon.png`, `public/icons/`, `public/brand/synapse-logo.png`) are the same shapes on a dark tile.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("shrink-0 text-brand", className)}>
      <circle cx="18" cy="26" r="13" fill="currentColor" opacity="0.2" />
      <g stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
        <line x1="18" y1="26" x2="35" y2="11" />
        <line x1="18" y1="26" x2="37" y2="36" />
      </g>
      <circle cx="35" cy="11" r="4.6" fill="currentColor" />
      <circle cx="37" cy="36" r="3.6" fill="currentColor" />
      <circle cx="18" cy="26" r="8.5" fill="currentColor" />
    </svg>
  );
}

/** The symbol with SYNAPSE beside it, set in the display font. */
export function Wordmark({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={cn("size-8", markClassName)} />
      <span className="font-display text-[1.7rem] uppercase leading-none tracking-wide">Synapse</span>
    </span>
  );
}
