"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Grid3x3, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { rememberTimesTable } from "@/features/skills/lib/practice/skill-memory";
import { skillHref } from "@/features/skills/lib/routes";
import type { MatrixCell, SquareCell } from "@/features/progress/server/progress-queries";

/** Weakness score: 0 = mastered, 100 = critical. Colour is paired with the number, never used alone. */
const BANDS = [
  { max: 20, label: "Strong", cell: "bg-success/25 text-success", swatch: "bg-success/25" },
  { max: 40, label: "Good", cell: "bg-success/12 text-success", swatch: "bg-success/12" },
  { max: 60, label: "Developing", cell: "bg-warning/18 text-warning", swatch: "bg-warning/18" },
  { max: 80, label: "Weak", cell: "bg-destructive/15 text-destructive", swatch: "bg-destructive/15" },
  { max: 101, label: "Critical", cell: "bg-destructive/30 text-destructive", swatch: "bg-destructive/30" },
] as const;

const bandFor = (score: number) => BANDS.find((b) => score < b.max) ?? BANDS[BANDS.length - 1];
const UNTRIED = "bg-secondary/60 text-muted-foreground/50";

const TABS = [
  { id: "times", label: "Times tables" },
  { id: "squares", label: "Squares" },
  { id: "cubes", label: "Cubes" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const RANGES = [10, 12, 20] as const;
type Range = (typeof RANGES)[number];
const RANGE_KEY = "mathz:tables:range";

/** What a tapped cell is about. */
type Pick = { kind: "times"; left: number; right: number } | { kind: "squares" | "cubes"; n: number };

interface Stat {
  attempts: number;
  accuracy: number;
  averageResponseTimeMs: number;
  weaknessScore: number;
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      {BANDS.map((b) => (
        <li key={b.label} className="flex items-center gap-1.5">
          <span className={cn("size-3 rounded", b.swatch)} /> {b.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-secondary/60" /> Not tried
      </li>
    </ul>
  );
}

/** Three figures over the tab's cells: how many are strong, how many need work, how many are untried. */
function Overview({ cells, total }: { cells: Stat[]; total: number }) {
  const strong = cells.filter((c) => c.weaknessScore < 40).length;
  const weak = cells.filter((c) => c.weaknessScore >= 60).length;
  const figures = [
    { label: "Mastered", value: strong, tone: "text-success" },
    { label: "Need work", value: weak, tone: "text-destructive" },
    { label: "Not tried", value: total - cells.length, tone: "text-muted-foreground" },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2">
      {figures.map((f) => (
        <div key={f.label} className="rounded-2xl bg-card px-3 py-3 text-center shadow-card sm:px-4">
          <dd className={cn("font-display text-4xl leading-none tabular-nums sm:text-5xl", f.tone)}>{f.value}</dd>
          <dt className="mt-1 font-label text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{f.label}</dt>
        </div>
      ))}
    </dl>
  );
}

/** The tapped cell's figures and a way to practise it. Before any tap it says how to use the grid. */
function Detail({ pick, stat, onPractise }: { pick: Pick | null; stat: Stat | undefined; onPractise: (pick: Pick) => void }) {
  if (!pick) {
    return <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">Tap a cell to see its accuracy and speed, and to practise it.</p>;
  }
  const fact = pick.kind === "times" ? `${pick.left} × ${pick.right} = ${pick.left * pick.right}` : pick.kind === "squares" ? `${pick.n}² = ${pick.n * pick.n}` : `${pick.n}³ = ${pick.n ** 3}`;
  const band = stat ? bandFor(stat.weaknessScore) : null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary px-3 py-2.5 shadow-card sm:px-4 sm:py-3" aria-live="polite">
      <div className="min-w-0">
        <p className="font-mono text-xl font-bold tabular-nums sm:text-2xl">{fact}</p>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          {stat ? (
            <>
              <span className={cn("mr-1.5 rounded px-1.5 py-0.5 text-xs font-semibold", band?.cell)}>{band?.label}</span>
              {stat.accuracy}% right · {secs(stat.averageResponseTimeMs)}<span className="max-sm:hidden"> on average · {stat.attempts} {stat.attempts === 1 ? "try" : "tries"}</span>
            </>
          ) : (
            "Not tried yet"
          )}
        </p>
      </div>
      <Button size="sm" className="shrink-0" onClick={() => onPractise(pick)}>
        <Target /> {pick.kind === "times" ? `Practise ×${pick.left}` : "Practise"}
      </Button>
    </div>
  );
}

/**
 * The Tables screen: one heatmap at a time (times tables, squares or cubes) with a summary above it. A tap on a cell shows its
 * figures (hover titles never appear on a phone), marks its row and column, and offers to practise it; the weakest facts are
 * listed under the grid.
 */
export function TablesExplorer({ multiplication, squares, cubes, maxCube }: { multiplication: MatrixCell[]; squares: SquareCell[]; cubes: SquareCell[]; maxCube: number }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("times");
  const [range, setRange] = useState<Range>(12);
  const [pick, setPick] = useState<Pick | null>(null);

  // The grid size is a preference kept on this device, so it is read after mount.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = Number(localStorage.getItem(RANGE_KEY));
        if (RANGES.includes(saved as Range)) setRange(saved as Range);
      } catch {
        // Storage unavailable: 12.
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const chooseRange = (next: Range) => {
    setRange(next);
    if (pick?.kind === "times" && (pick.left > next || pick.right > next)) setPick(null);
    try {
      localStorage.setItem(RANGE_KEY, String(next));
    } catch {
      // Not remembered.
    }
  };

  const pairs = useMemo(() => new Map(multiplication.map((p) => [`${p.left}x${p.right}`, p])), [multiplication]);
  const squareMap = useMemo(() => new Map(squares.map((s) => [s.n, s])), [squares]);
  const cubeMap = useMemo(() => new Map(cubes.map((c) => [c.n, c])), [cubes]);
  const nums = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  /** Up to 1–12 the grid fits the screen's width; 1–20 scrolls. */
  const fluid = range !== 20;
  const head = fluid ? "h-7 sm:h-10" : "size-8 sm:size-10";
  const inRange = multiplication.filter((p) => p.left <= range && p.right <= range);
  const tabCells: Stat[] = tab === "times" ? inRange : tab === "squares" ? squares : cubes;
  const tabTotal = tab === "times" ? range * range : tab === "squares" ? 100 : maxCube;

  const statFor = (p: Pick | null): Stat | undefined => (!p ? undefined : p.kind === "times" ? pairs.get(`${p.left}x${p.right}`) : p.kind === "squares" ? squareMap.get(p.n) : cubeMap.get(p.n));

  // The weakest facts on this tab that still need work, worst first.
  const weakest: { pick: Pick; stat: Stat }[] = (
    tab === "times"
      ? inRange.map((p) => ({ pick: { kind: "times", left: p.left, right: p.right } as Pick, stat: p as Stat }))
      : (tab === "squares" ? squares : cubes).map((c) => ({ pick: { kind: tab, n: c.n } as Pick, stat: c as Stat }))
  )
    .filter((x) => x.stat.weaknessScore >= 40)
    .sort((a, b) => b.stat.weaknessScore - a.stat.weaknessScore)
    .slice(0, 6);

  const practise = (p: Pick) => {
    if (p.kind === "times") {
      rememberTimesTable(p.left, nums(Math.max(range, 12)));
      router.push(skillHref("multiplication"));
    } else {
      router.push(skillHref("square"));
    }
  };

  const factLabel = (p: Pick) => (p.kind === "times" ? `${p.left} × ${p.right}` : p.kind === "squares" ? `${p.n}²` : `${p.n}³`);
  const samePick = (a: Pick | null, b: Pick) => !!a && a.kind === b.kind && (a.kind === "times" && b.kind === "times" ? a.left === b.left && a.right === b.right : a.kind !== "times" && b.kind !== "times" && a.n === b.n);

  /** One cell of the squares or cubes grid. */
  const powerCell = (kind: "squares" | "cubes", n: number) => {
    const cell = (kind === "squares" ? squareMap : cubeMap).get(n);
    const me: Pick = { kind, n };
    const selected = samePick(pick, me);
    return (
      <button
        key={n}
        type="button"
        aria-pressed={selected}
        aria-label={`${n}${kind === "squares" ? "²" : "³"}: ${cell ? `score ${cell.weaknessScore}` : "not tried"}`}
        onClick={() => setPick(selected ? null : me)}
        className={cn(
          "flex h-12 flex-col items-center justify-center rounded-lg font-mono text-xs tabular-nums transition-transform duration-100 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          cell ? bandFor(cell.weaknessScore).cell : UNTRIED,
          selected && "ring-2 ring-foreground"
        )}
      >
        <span className="font-semibold">
          {n}
          {kind === "squares" ? "²" : "³"}
        </span>
        <span className="text-[10px] opacity-80">{cell ? cell.weaknessScore : "·"}</span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Tables" className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1 sm:max-w-md">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setPick(null);
            }}
            className={cn("h-9 rounded-lg text-sm font-medium transition-colors pointer-coarse:h-10", tab === t.id ? "bg-brand font-semibold text-brand-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Overview cells={tabCells} total={tabTotal} />

      <section className="space-y-4 rounded-2xl bg-card p-4 shadow-card sm:p-6" aria-label={TABS.find((t) => t.id === tab)?.label}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {tab === "times"
              ? `${inRange.length} of ${range * range} pairs tried, 1×1 to ${range}×${range}.`
              : tab === "squares"
                ? `The squares of 1 to 100, from every square, root and missing-value question. ${squares.length} of 100 tried.`
                : `The cubes of 1 to ${maxCube}, from every cube and cube-root question. ${cubes.length} of ${maxCube} tried.`}
          </p>
          {tab === "times" && (
            <div role="group" aria-label="Grid size" className="flex gap-1 rounded-lg bg-secondary p-1">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={range === r}
                  onClick={() => chooseRange(r)}
                  className={cn("h-7 rounded-md px-2.5 font-mono text-xs font-semibold tabular-nums transition-colors pointer-coarse:h-9", range === r ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  1–{r}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Stays in view while the grid scrolls, so a cell tapped low in the grid still shows its details. */}
        <div className="sticky top-[calc(env(safe-area-inset-top)+0.5rem)] z-20 sm:top-4">
          <Detail pick={pick} stat={statFor(pick)} onPractise={practise} />
        </div>

        {tab === "times" ? (
          <div className="-mx-1 overflow-x-auto pb-1">
            {/* Cells keep their size: on a phone the 1–20 grid scrolls sideways rather than squeezing the numbers together. */}
            {/* Up to 1–12 the cells shrink to fit a phone's width (at most 2.5rem each); the 1–20 grid keeps full-size cells and scrolls sideways. */}
            <table
              className={cn("mx-auto border-separate border-spacing-[3px] text-[11px] sm:text-xs", fluid ? "w-full table-fixed" : "min-w-max")}
              style={fluid ? { maxWidth: `${(range + 1) * 2.7}rem` } : undefined}
              aria-label="Weakness score by multiplication pair"
            >
              <thead>
                <tr>
                  <th scope="col" className={cn("sticky left-0 z-10 rounded-md bg-secondary font-mono text-muted-foreground", head)}>
                    ×
                  </th>
                  {nums(range).map((n) => (
                    <th key={n} scope="col" className={cn("rounded-md font-mono font-medium", head, pick?.kind === "times" && pick.right === n ? "bg-brand text-brand-foreground" : "text-muted-foreground")}>
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nums(range).map((left) => (
                  <tr key={left}>
                    <th scope="row" className={cn("sticky left-0 z-10 rounded-md font-mono font-medium", head, pick?.kind === "times" && pick.left === left ? "bg-brand text-brand-foreground" : "bg-card text-muted-foreground")}>
                      {left}
                    </th>
                    {nums(range).map((right) => {
                      const pair = pairs.get(`${left}x${right}`);
                      const me: Pick = { kind: "times", left, right };
                      const selected = samePick(pick, me);
                      const onLine = pick?.kind === "times" && (pick.left === left || pick.right === right);
                      return (
                        <td key={right} className="p-0">
                          <button
                            type="button"
                            aria-pressed={selected}
                            aria-label={`${left} × ${right}: ${pair ? `score ${pair.weaknessScore}` : "not tried"}`}
                            onClick={() => setPick(selected ? null : me)}
                            className={cn(
                              "grid place-items-center rounded-md font-mono tabular-nums transition-[transform,opacity] duration-100 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                              fluid ? "aspect-square w-full" : "size-8 sm:size-10",
                              pair ? bandFor(pair.weaknessScore).cell : UNTRIED,
                              selected && "relative z-[1] scale-110 ring-2 ring-foreground",
                              pick?.kind === "times" && !onLine && "opacity-45"
                            )}
                          >
                            {pair ? pair.weaknessScore : "·"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-[3px] sm:grid-cols-10" role="group" aria-label={tab === "squares" ? "Weakness score by number squared" : "Weakness score by number cubed"}>
            {nums(tab === "squares" ? 100 : maxCube).map((n) => powerCell(tab, n))}
          </div>
        )}

        <div className="border-t border-border pt-4">
          <Legend />
        </div>
      </section>

      <section className="rounded-2xl bg-card p-4 shadow-card sm:p-6" aria-labelledby="weakest-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="weakest-title" className="font-display text-2xl uppercase tracking-wide">
            Needs work
          </h2>
          <Link href={skillHref(tab === "times" ? "multiplication" : "square")} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Open skill <ArrowRight />
          </Link>
        </div>
        {weakest.length > 0 ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {weakest.map(({ pick: p, stat }) => (
              <li key={factLabel(p)}>
                <button
                  type="button"
                  onClick={() => setPick(p)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2.5 text-left transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="font-mono font-semibold tabular-nums">{factLabel(p)}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    {stat.accuracy}% · {secs(stat.averageResponseTimeMs)}
                    <span className={cn("rounded px-1.5 py-0.5 font-semibold", bandFor(stat.weaknessScore).cell)}>{stat.weaknessScore}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Grid3x3 className="size-4" aria-hidden />
            {tabCells.length === 0 ? "Nothing tried here yet. Practise a little and your weak spots will show up here." : "Nothing here needs work. Well done."}
          </p>
        )}
      </section>
    </div>
  );
}
