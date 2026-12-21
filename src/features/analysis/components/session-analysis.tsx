"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Analysis } from "@/features/analysis/lib/analysis";
import { GRADES, GRADE_BLURB, GRADE_LABEL, type Grade } from "@/features/analysis/lib/grades";

const GRADE_TEXT: Record<Grade, string> = {
  zap: "text-grade-zap",
  rush: "text-grade-rush",
  pace: "text-grade-pace",
  crawl: "text-grade-crawl",
  freeze: "text-grade-freeze",
};
const GRADE_BG: Record<Grade, string> = {
  zap: "bg-grade-zap",
  rush: "bg-grade-rush",
  pace: "bg-grade-pace",
  crawl: "bg-grade-crawl",
  freeze: "bg-grade-freeze",
};

const OUTCOME_LABEL = { correct: "Correct", incorrect: "Wrong", skipped: "Skipped", timed_out: "Timed out" } as const;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "statistics", label: "Statistics" },
  { id: "types", label: "Presets" },
  { id: "questions", label: "Questions" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function GradeChip({ grade }: { grade: Grade }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", GRADE_TEXT[grade])}>
      <span className={cn("size-2 rounded-full", GRADE_BG[grade])} aria-hidden />
      {GRADE_LABEL[grade]}
    </span>
  );
}

/** Correct answers so far at second `t` (the staircase is flat between steps). */
function scoreAt(analysis: Analysis, t: number): number {
  let score = 0;
  for (const p of analysis.timeline) if (p.t <= t) score = p.score;
  return score;
}

function Timeline({ analysis }: { analysis: Analysis }) {
  const max = Math.max(1, analysis.correct);
  const end = Math.max(1, Math.ceil(analysis.totalSeconds));
  const [at, setAt] = useState<number | null>(null);
  const t = at ?? analysis.totalSeconds;
  const move = (state: { activeLabel?: string | number } | null | undefined) => {
    const x = Number(state?.activeLabel);
    if (Number.isFinite(x)) setAt(Math.min(Math.max(x, 0), analysis.totalSeconds));
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        {analysis.shape && <span className="rounded-full bg-grade-rush/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-grade-rush">{analysis.shape}</span>}
        <span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs tabular-nums">
          Q {scoreAt(analysis, t)} <span className="text-muted-foreground">·</span> {t.toFixed(0)}s
        </span>
      </div>
      <div className="h-64 w-full touch-pan-y" role="img" aria-label={`Correct answers over time: ${analysis.correct} in ${analysis.totalSeconds.toFixed(0)} seconds.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={analysis.timeline} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} onMouseMove={move} onTouchMove={move} onMouseLeave={() => setAt(null)}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              domain={[0, end]}
              tickFormatter={(v: number) => `${Math.round(v)}s`}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
              tickMargin={8}
            />
            <YAxis domain={[0, max]} allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
            <Tooltip content={() => null} cursor={false} />
            {at !== null && <ReferenceLine x={at} stroke="var(--muted-foreground)" strokeDasharray="3 3" />}
            <Line type="stepAfter" dataKey="score" stroke="var(--grade-pace)" strokeWidth={2.5} dot={false} activeDot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function SolveQuality({ analysis, onExplain }: { analysis: Analysis; onExplain: () => void }) {
  const { counts, cutoffs, correct } = analysis;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Solve quality</CardTitle>
        <CardDescription>
          {cutoffs.source === "history"
            ? `Each correct answer, ranked against your own ${cutoffs.sample} earlier correct answers.`
            : "Based on default speeds until you have more history. It becomes personal after about 20 correct answers."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {correct > 0 && (
          <div className="flex h-2.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
            {GRADES.map((g) => (counts[g] > 0 ? <span key={g} className={GRADE_BG[g]} style={{ width: `${(counts[g] / correct) * 100}%` }} /> : null))}
          </div>
        )}
        <ul className="divide-y divide-border">
          {GRADES.map((g) => (
            <li key={g} className="flex items-center justify-between py-2.5">
              <GradeChip grade={g} />
              <span className="font-mono text-lg font-semibold tabular-nums">{counts[g]}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onExplain} className="text-sm underline decoration-dashed underline-offset-4 hover:text-foreground text-muted-foreground">
          What are Zaps, Rushes, Paces?
        </button>
      </CardContent>
    </Card>
  );
}

function Explainer({ analysis, onClose }: { analysis: Analysis; onClose: () => void }) {
  const { cutoffs } = analysis;
  const limits: Record<Grade, string> = {
    zap: `up to ${secs(cutoffs.p5)}`,
    rush: `${secs(cutoffs.p5)} to ${secs(cutoffs.p25)}`,
    pace: `${secs(cutoffs.p25)} to ${secs(cutoffs.p75)}`,
    crawl: `${secs(cutoffs.p75)} to ${secs(cutoffs.p95)}`,
    freeze: `over ${secs(cutoffs.p95)}`,
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="solve-quality-title"
        className="max-h-[85dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-2xl border border-border bg-card p-6 shadow-pop sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="solve-quality-title" className="text-2xl font-semibold tracking-tight">Solve quality</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every correct answer is ranked against your own earlier correct answers on this skill. Wrong answers are not graded.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:text-foreground">
            <X className="size-5" />
          </button>
        </div>
        <ul className="space-y-4">
          {GRADES.map((g) => (
            <li key={g} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <GradeChip grade={g} />
                <span className="font-mono text-xs text-muted-foreground">{limits[g]} · {GRADE_BLURB[g].range}</span>
              </div>
              <p className="text-sm text-muted-foreground">{GRADE_BLURB[g].text}</p>
            </li>
          ))}
        </ul>
        <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
          {cutoffs.source === "history"
            ? `Speeds come from your ${cutoffs.sample} earlier correct answers.`
            : "These are default speeds. After about 20 correct answers they switch to your own."}
        </p>
      </div>
    </div>
  );
}

const RANGE = 10;

/** Time per question as a line, with ranges of ten and a stepper to read one question at a time. */
function TimeGraph({ analysis }: { analysis: Analysis }) {
  const total = analysis.items.length;
  const [range, setRange] = useState(-1); // -1 = all
  const [picked, setPicked] = useState(0);
  const pages = Math.ceil(total / RANGE);
  const data = useMemo(
    () =>
      analysis.items
        .map((item, i) => ({ n: i + 1, sec: item.timeMs / 1000, ok: item.outcome === "correct" }))
        .filter((d) => range < 0 || (d.n > range * RANGE && d.n <= (range + 1) * RANGE)),
    [analysis.items, range]
  );
  const sel = Math.min(Math.max(picked, 0), total - 1);
  const item = analysis.items[sel];
  const step = (by: number) => setPicked(Math.min(total - 1, Math.max(0, sel + by)));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time per question</CardTitle>
        <CardDescription>Tap a point to read that question. Red dots were not correct. The dotted line is your average time on correct answers.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-52 w-full" role="img" aria-label="Time taken for each question">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 8, right: 8, bottom: 0, left: -20 }}
              onClick={(state) => {
                const n = Number(state?.activeLabel);
                if (Number.isFinite(n)) setPicked(n - 1);
              }}
            >
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="n" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={{ stroke: "var(--border)" }} tickLine={false} tickFormatter={(v: number) => `Q${v}`} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}s`} />
              {analysis.correct > 0 && <ReferenceLine y={analysis.averageCorrectMs / 1000} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
              <Tooltip
                formatter={(value) => [`${Number(value).toFixed(1)}s`, "Time"]}
                labelFormatter={(n) => `Question ${n}`}
                contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)", fontSize: 12, boxShadow: "var(--shadow-pop)" }}
              />
              <Line
                type="monotone"
                dataKey="sec"
                stroke="var(--grade-pace)"
                strokeWidth={2}
                isAnimationActive={false}
                dot={(props: { cx?: number; cy?: number; payload?: { n: number; ok: boolean }; index?: number }) => {
                  const { cx, cy, payload, index } = props;
                  if (cx === undefined || cy === undefined || !payload) return <g key={index} />;
                  const active = payload.n === sel + 1;
                  return <circle key={index} cx={cx} cy={cy} r={active ? 5 : 3} fill={payload.ok ? "var(--grade-pace)" : "var(--destructive)"} stroke={active ? "var(--foreground)" : "none"} strokeWidth={2} />;
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {pages > 1 && (
          <div className="flex flex-wrap justify-center gap-2">
            {[-1, ...Array.from({ length: pages }, (_, i) => i)].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                aria-pressed={range === r}
                className={cn("rounded-full border px-3 py-1 text-xs font-medium", range === r ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground")}
              >
                {r < 0 ? "All" : `Q${r * RANGE + 1}–${Math.min(total, (r + 1) * RANGE)}`}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
          <button type="button" onClick={() => step(-1)} disabled={sel === 0} aria-label="Previous question" className="rounded-md p-1 disabled:opacity-30">
            <ChevronLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-xs text-muted-foreground">Question {sel + 1} of {total}</p>
            <p className="truncate font-mono font-semibold">{item.label} <span className="text-muted-foreground">→</span> {item.correctAnswer}</p>
            <p className="text-xs text-muted-foreground">
              {secs(item.timeMs)} · {item.grade ? GRADE_LABEL[item.grade] : item.outcome === "incorrect" ? `You answered ${item.yourAnswer ?? "—"}` : OUTCOME_LABEL[item.outcome]}
              {item.outcome === "correct" && analysis.averageCorrectMs > 0 && (
                <> · {item.timeMs <= analysis.averageCorrectMs ? "faster" : "slower"} than your average</>
              )}
            </p>
          </div>
          <button type="button" onClick={() => step(1)} disabled={sel === total - 1} aria-label="Next question" className="rounded-md p-1 disabled:opacity-30">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

function Statistics({ analysis }: { analysis: Analysis }) {
  const rows: [string, string][] = [
    ["Accuracy", `${analysis.accuracy}%`],
    ["Correct", `${analysis.correct}/${analysis.attempted}`],
    ["Average time (correct)", analysis.correct ? secs(analysis.averageCorrectMs) : "—"],
    ["Fastest answer", analysis.fastestMs === null ? "—" : secs(analysis.fastestMs)],
    ["Slowest answer", analysis.slowestMs === null ? "—" : secs(analysis.slowestMs)],
    ["Longest streak", `${analysis.longestStreak}`],
    ["Hints used", `${analysis.hintsUsed}`],
  ];
  return (
    <div className="space-y-6">
      <TimeGraph analysis={analysis} />
      <Card>
        <CardContent className="pt-6">
          <dl className="divide-y divide-border">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between py-2.5 text-sm">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-mono font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}


function ByType({ analysis, practiceHref }: { analysis: Analysis; practiceHref?: string }) {
  const [fastestFirst, setFastestFirst] = useState(true);
  const groups = useMemo(
    () => [...analysis.groups].sort((a, b) => (fastestFirst ? a.averageMs - b.averageMs : b.averageMs - a.averageMs)),
    [analysis.groups, fastestFirst]
  );
  if (groups.length === 0) return <p className="text-sm text-muted-foreground">No question types to compare.</p>;
  const fastest = Math.min(...analysis.groups.map((g) => g.averageMs));
  const slowest = Math.max(...analysis.groups.map((g) => g.averageMs));
  const longest = Math.max(1, slowest);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[true, false].map((f) => (
          <button
            key={String(f)}
            type="button"
            aria-pressed={fastestFirst === f}
            onClick={() => setFastestFirst(f)}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium", fastestFirst === f ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground")}
          >
            {f ? "Fastest → slowest" : "Slowest → fastest"}
          </button>
        ))}
      </div>
      {groups.map((g) => {
        const accuracy = Math.round((g.correct / g.attempted) * 100);
        return (
          <Card key={g.group}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline justify-between gap-2 text-base">
                <span>{g.group}</span>
                <span className="text-xs font-normal text-muted-foreground">{g.attempted} {g.attempted === 1 ? "question" : "questions"}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="mb-1 flex justify-between"><span className="text-muted-foreground">Avg time</span><span className="font-mono font-semibold tabular-nums">{secs(g.averageMs)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-grade-pace" style={{ width: `${(g.averageMs / longest) * 100}%` }} /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between"><span className="text-muted-foreground">Accuracy</span><span className="font-mono font-semibold tabular-nums">{accuracy}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-grade-rush" style={{ width: `${accuracy}%` }} /></div>
              </div>
              {g.correctMs !== null && g.usualMs !== null && (
                <p className="text-xs text-muted-foreground">
                  Correct answers {secs(g.correctMs)}, your usual {secs(g.usualMs)}{" "}
                  <span className={cn("font-semibold", g.correctMs <= g.usualMs ? "text-grade-pace" : "text-grade-crawl")}>
                    ({g.correctMs <= g.usualMs ? "" : "+"}{((g.correctMs - g.usualMs) / 1000).toFixed(1)}s)
                  </span>
                </p>
              )}
              {analysis.groups.length > 1 && (g.averageMs === fastest || g.averageMs === slowest) && (
                <p className={cn("text-xs font-medium", g.averageMs === fastest ? "text-grade-pace" : "text-grade-crawl")}>
                  {g.averageMs === fastest ? "Fastest type this session" : "Slowest type this session"}
                </p>
              )}
              {practiceHref && (
                <Link href={practiceHref} className="inline-block text-xs font-semibold underline underline-offset-4">Practice this →</Link>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function Questions({ analysis }: { analysis: Analysis }) {
  return (
    <Card>
      <CardContent className="pt-2">
        <ol className="divide-y divide-border">
          {analysis.items.map((item, i) => (
            <li key={i} className="flex items-center gap-3 py-3 text-sm">
              <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono font-semibold">
                  {item.label} <span className="text-muted-foreground">→</span> {item.correctAnswer}
                </span>
                {item.outcome !== "correct" && (
                  <span className="block text-xs text-muted-foreground">
                    {item.outcome === "incorrect" ? `You answered ${item.yourAnswer ?? "—"}` : OUTCOME_LABEL[item.outcome]}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-mono tabular-nums">{secs(item.timeMs)}</span>
                {item.grade ? <GradeChip grade={item.grade} /> : <span className="text-xs font-semibold text-destructive">{OUTCOME_LABEL[item.outcome]}</span>}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

/** Timeline, solve quality, statistics and every question of one finished session. */
export function SessionAnalysis({ analysis, practiceHref, header }: { analysis: Analysis; practiceHref?: string; header?: React.ReactNode }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [explaining, setExplaining] = useState(false);
  if (analysis.attempted === 0) return null;
  return (
    <section aria-label="Session analysis" className="space-y-4">
      {/* The header and the tabs stay in view while the panel below scrolls. */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 space-y-3 bg-background px-4 pt-2 sm:top-0 sm:-mx-6 sm:px-6">
      {header}
      <div role="tablist" className="flex border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`analysis-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="analysis-panel"
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px flex-1 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === t.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      </div>
      <div id="analysis-panel" role="tabpanel" aria-labelledby={`analysis-tab-${tab}`} className="space-y-4">
        {tab === "overview" && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Score over time</CardTitle>
                <CardDescription>Each step up is a correct answer. Drag across the chart to see how many you had at that moment.</CardDescription>
              </CardHeader>
              <CardContent>
                <Timeline analysis={analysis} />
              </CardContent>
            </Card>
            <SolveQuality analysis={analysis} onExplain={() => setExplaining(true)} />
          </>
        )}
        {tab === "statistics" && <Statistics analysis={analysis} />}
        {tab === "types" && <ByType analysis={analysis} practiceHref={practiceHref} />}
        {tab === "questions" && <Questions analysis={analysis} />}
      </div>
      {explaining && <Explainer analysis={analysis} onClose={() => setExplaining(false)} />}
    </section>
  );
}
