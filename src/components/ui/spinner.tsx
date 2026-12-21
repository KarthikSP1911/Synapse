import { cn } from "@/lib/utils";

/**
 * The loading spinner: a faint ring with a moving arc in the brand colour. Purely visual: put it inside an element
 * with `role="status"` and a label. Reduced motion stops the turn, and the arc still shows that something is loading.
 */
export function Spinner({ className }: { className?: string }) {
  return <div aria-hidden className={cn("size-7 animate-spin rounded-full border-2 border-foreground/10 border-t-brand motion-reduce:animate-none", className)} />;
}
