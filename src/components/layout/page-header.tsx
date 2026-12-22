import { AccentTile, accentStyle } from "@/components/common/accent-tile";
import { BackButton } from "@/features/analysis/components/back-button";
import { cn } from "@/lib/utils";
import type { AccentId } from "@/lib/accent";

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
  /** The skill or game this page is for: shows its tile in the active state beside the title, and the title in its accent. */
  accent?: AccentId;
  /** Where the back control goes and what it says. Phones always show one (to practice by default); larger screens only when this is given. */
  back?: { href: string; label: string };
}

export function PageHeader({ title, description, eyebrow, actions, className, accent, back }: PageHeaderProps) {
  return (
    <>
      {/* Phones: a back button beside a plain title, like a native screen, with the description and actions below. */}
      <div className={cn("space-y-3 sm:hidden", className)}>
        <div className="flex items-center gap-4">
          <BackButton label={back?.label ?? "Back to practice"} href={back?.href ?? "/"} />
          <h1 className="min-w-0 truncate text-2xl font-semibold">{title}</h1>
        </div>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("hidden flex-col gap-4 sm:flex sm:flex-row sm:items-end sm:justify-between", className)}>
        <div className="flex items-end gap-4">
        {back && <BackButton label={back.label} href={back.href} className="mb-1" />}
        <div className="space-y-1.5">
          {eyebrow && <p className="font-label text-xs font-semibold uppercase tracking-widest text-muted-foreground">{eyebrow}</p>}
          {accent ? (
            <div className="flex items-center gap-4">
              <AccentTile id={accent} active />
              <h1 className="accent-label font-display text-4xl font-normal uppercase tracking-wide sm:text-5xl" data-active style={accentStyle(accent)}>
                {title}
              </h1>
            </div>
          ) : (
            <h1 className="font-display text-4xl font-normal uppercase tracking-wide sm:text-5xl">{title}</h1>
          )}
          {description && <p className="max-w-2xl text-balance text-muted-foreground">{description}</p>}
        </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </>
  );
}

/** `tight`: little padding and gaps, for result screens that should show their content straight away. */
export function Page({ children, className, narrow, tight }: { children: React.ReactNode; className?: string; narrow?: boolean; tight?: boolean }) {
  return (
    <div className={cn("container", tight ? "py-3 sm:py-4" : "py-4 sm:py-6", narrow && "max-w-3xl", className)}>
      <div className={tight ? "space-y-4" : "space-y-5 sm:space-y-8"}>{children}</div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "success" | "warning" | "danger";
  /** A small decorative icon at the top right. */
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {icon}
      </div>
      <p
        className={cn(
          "mt-2 font-mono text-3xl font-semibold tabular-nums tracking-tight",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-destructive"
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
