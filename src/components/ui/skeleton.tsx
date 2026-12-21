import { cn } from "@/lib/utils";

/**
 * A placeholder block while content loads. Its tint is a share of the text colour, so it reads on the page background
 * and on a card in both themes, and it pulses gently (not at all for reduced motion). Give it a size and a radius.
 */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden data-slot="skeleton" className={cn("animate-pulse rounded-md bg-foreground/[0.07] motion-reduce:animate-none", className)} {...props} />;
}
