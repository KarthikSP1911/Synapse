import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const LOOK =
  "grid size-10 shrink-0 place-items-center rounded-lg border border-b-[3px] border-foreground/25 border-b-foreground/40 bg-card text-foreground transition-[transform,border-width] hover:bg-secondary active:translate-y-px active:border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The square, raised back button of the result screens: a link when given `href`, otherwise a button. */
export function BackButton({ label, href, onClick, className }: { label: string; href?: string; onClick?: () => void; className?: string }) {
  const icon = <ArrowLeft className="size-5" aria-hidden />;
  if (href) {
    return (
      <Link href={href} aria-label={label} className={cn(LOOK, className)}>
        {icon}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cn(LOOK, className)}>
      {icon}
    </button>
  );
}
