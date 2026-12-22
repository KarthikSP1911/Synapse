import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Page, PageHeader } from "@/components/layout/page-header";
import { accentStyle } from "@/components/common/accent-tile";
import { buttonVariants } from "@/components/ui/button";
import { skillHref } from "@/features/skills/lib/routes";
import { TIP_GROUPS } from "@/features/tips/lib/tips";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tips & Tricks" };

/** Shortcuts for mental maths, a topic at a time, each with a worked example and a way to practise it. The same for everyone, so it is static. */
export default function TipsPage() {
  const count = TIP_GROUPS.reduce((n, g) => n + g.tips.length, 0);
  return (
    <Page>
      <PageHeader title="Tips & Tricks" description={`${count} shortcuts that make mental maths faster, each with a worked example.`} back={{ href: "/", label: "Back to practice" }} />

      <nav aria-label="Topics" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TIP_GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            style={accentStyle(g.skill)}
            className="shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {g.title}
          </a>
        ))}
      </nav>

      {TIP_GROUPS.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-4 space-y-3" style={accentStyle(group.skill)}>
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${group.id}-title`} className="font-display text-3xl uppercase tracking-wide text-[var(--accent)]">
              {group.title}
            </h2>
            <Link href={skillHref(group.skill)} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0")}>
              Practise <ArrowRight />
            </Link>
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {group.tips.map((tip) => (
              <li key={tip.id} className="relative overflow-hidden rounded-2xl bg-card p-5 shadow-card">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[var(--accent)]" />
                <h3 className="text-lg font-semibold">{tip.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{tip.rule}</p>
                <div className="mt-4 rounded-xl bg-secondary/60 px-4 py-3">
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {tip.example.question} = <span className="text-[var(--accent)]">{tip.example.answer}</span>
                  </p>
                  <ol className="mt-2 space-y-0.5 font-mono text-sm text-muted-foreground">
                    {tip.example.steps.map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden className="text-foreground/40">
                          {i + 1}.
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
