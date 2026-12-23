"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Hourglass } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { cn } from "@/lib/utils";
import { StatTile } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { browserTimeZone } from "@/features/progress/lib/streak";
import { useScreenTimeData, type DataSource } from "@/features/screentime/components/use-screen-time-data";
import { dailyTrend, formatDuration, formatDurationShort, hourLabel, hourRangeLabel, neededRanges, PERIODS, rangeOf, shiftAnchor, summarize, type Bucket, type Period, type Series, type Summary, type TrendPoint } from "@/features/screentime/lib/summary";
import { localDay } from "@/features/screentime/lib/zone";

const PERIOD_LABEL: Record<Period, string> = { day: "Day", week: "Week", month: "Month", year: "Year" };
const BY: Record<Period, string> = { day: "By hour", week: "By day", month: "By day", year: "By month" };
const PER: Record<Period, string> = { day: "per hour", week: "per day", month: "per day", year: "per month" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const subscribeNothing = () => () => {};
/** The data lives in the browser: render it only after mounting, so the first render matches the server's. */
const useMounted = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
const shortDay = fmt({ day: "numeric", month: "short" });
const monthYear = fmt({ month: "long", year: "numeric" });
const fullDate = fmt({ day: "numeric", month: "long", year: "numeric" });

function rangeTitle(period: Period, anchor: string, today: string): string {
  const range = rangeOf(period, anchor);
  if (period === "day") return anchor === today ? "Today" : anchor === shiftAnchor("day", today, -1) ? "Yesterday" : longDay.format(asDate(anchor));
  if (period === "week") return range.start === rangeOf("week", today).start ? "This week" : `${shortDay.format(asDate(range.start))} – ${shortDay.format(asDate(range.end))}`;
  if (period === "year") return range.start === rangeOf("year", today).start ? "This year" : range.start.slice(0, 4);
  return range.start === rangeOf("month", today).start ? "This month" : monthYear.format(asDate(range.start));
}

/** Chart values are in minutes. */
const minutes = (ms: number) => Math.round((ms / 60_000) * 10) / 10;

export function ScreenTimeView() {
  const mounted = useMounted();
  if (!mounted) return <ViewSkeleton />;
  return <ScreenTime />;
}

function ScreenTime() {
  const [timeZone] = useState(browserTimeZone);
  const [today] = useState(() => localDay(Date.now(), timeZone));
  const [period, setPeriod] = useState<Period>("week");
  const [anchor, setAnchor] = useState(today);
  const data = useScreenTimeData(neededRanges(period, anchor, today), timeZone);

  const atLatest = rangeOf(period, anchor).end >= today;
  const changePeriod = (next: Period) => {
    setPeriod(next);
    setAnchor(today);
  };

  if (!data) return <ViewSkeleton />;
  const sinceDay = data.since === null ? null : localDay(data.since, timeZone);
  const summary = summarize({ records: data.records, allTime: data.allTime, period, anchor, today, timeZone, sinceDay });
  const trend = dailyTrend(data.records, today, timeZone, sinceDay);
  const title = rangeTitle(period, anchor, today);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Period" className="grid w-full max-w-sm grid-cols-4 gap-1 rounded-xl bg-secondary p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              onClick={() => changePeriod(p)}
              className={cn("h-9 rounded-lg font-label text-xs font-semibold uppercase tracking-wider transition-colors", period === p ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <button type="button" onClick={() => setAnchor(shiftAnchor(period, anchor, -1))} aria-label={`Previous ${period}`} className="grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-secondary">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <p className={cn("min-w-40 text-center font-semibold transition-opacity", data.loading && "opacity-50")} aria-live="polite">
            {title}
          </p>
          <button
            type="button"
            onClick={() => setAnchor(shiftAnchor(period, anchor, 1))}
            disabled={atLatest}
            aria-label={`Next ${period}`}
            className="grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-secondary disabled:opacity-40 disabled:hover:bg-card"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <Tiles summary={summary} period={period} />

      <div className={cn("space-y-5 transition-opacity sm:space-y-6", data.loading && "opacity-50")}>
        <Card>
          <CardHeader>
            <CardTitle>{BY[period]}</CardTitle>
            <CardDescription>
              {formatDuration(summary.total)} in total
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.total === 0 ? <Empty since={data.since} /> : <TimeChart buckets={summary.chart.buckets} series={summary.chart.series} period={period} average={summary.chart.average} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Last 30 days</CardTitle>
            <CardDescription>{trend.average > 0 ? `${formatDuration(trend.average)} a day on average` : "Your daily time, day by day."}</CardDescription>
          </CardHeader>
          <CardContent>
            {trend.points.every((p) => p.total === 0) ? <Empty since={data.since} /> : <TrendChart points={trend.points} average={trend.average} />}
          </CardContent>
        </Card>

        <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>By game</CardTitle>
              <CardDescription>Where the time went, most first.</CardDescription>
            </CardHeader>
            <CardContent>
              <Breakdown summary={summary} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Patterns</CardTitle>
              <CardDescription>When and how long you play.</CardDescription>
            </CardHeader>
            <CardContent>
              <PatternsPanel summary={summary} />
            </CardContent>
          </Card>
        </div>
      </div>

      <Footnote since={data.since} source={data.source} />
    </div>
  );
}

/** A tile value: compact and a step smaller on phones, where two tiles share the width. */
function TileValue({ ms }: { ms: number }) {
  return (
    <>
      <span className="text-2xl sm:hidden">{formatDurationShort(ms)}</span>
      <span className="max-sm:hidden">{formatDuration(ms)}</span>
    </>
  );
}

function Tiles({ summary, period }: { summary: Summary; period: Period }) {
  const { tiles } = summary;
  const change = tiles.change;
  const changeText = change === null ? "—" : `${change > 0 ? "+" : ""}${Math.round(change * 100)}%`;
  return (
    // Seven tiles: the change spans two columns so both the 2- and the 4-column grid come out even.
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatTile label="Today" value={<TileValue ms={tiles.today} />} />
      <StatTile label="This week" value={<TileValue ms={tiles.week} />} />
      <StatTile label="This month" value={<TileValue ms={tiles.month} />} />
      <StatTile label="This year" value={<TileValue ms={tiles.year} />} />
      <StatTile label="All time" value={<TileValue ms={tiles.allTime} />} />
      <StatTile label="Daily average" value={<TileValue ms={tiles.dailyAverage} />} hint={`Over the ${period} shown`} />
      <div className="col-span-2 grid">
        <StatTile
          label="Change"
          value={<span className="max-sm:text-2xl">{changeText}</span>}
          hint={change === null ? "Nothing to compare yet" : `Daily average vs the ${period} before`}
          icon={change === null || change === 0 ? undefined : change > 0 ? <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden /> : <ArrowDownRight className="size-4 text-muted-foreground" aria-hidden />}
        />
      </div>
    </div>
  );
}

const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" };

/** "32m" or "1.5h" for an axis or a reference line. */
const axisLabel = (useHours: boolean) => (minutesValue: number) => (useHours ? `${Math.round((minutesValue / 60) * 10) / 10}h` : `${Math.round(minutesValue)}m`);

/** The label at the right end of a dashed average line: its name and number, in the secondary text colour. */
function AverageLabel({ viewBox, text }: { viewBox?: { x?: number; y?: number; width?: number }; text: string }) {
  const x = (viewBox?.x ?? 0) + (viewBox?.width ?? 0);
  const y = viewBox?.y ?? 0;
  return (
    // A halo in the card's colour keeps the label readable where the data runs through it.
    <text x={x} y={y - 6} textAnchor="end" fontSize={11} fontWeight={600} fill="var(--muted-foreground)" stroke="var(--card)" strokeWidth={4} paintOrder="stroke">
      {text}
    </text>
  );
}

/** Keeps the tooltip above the bars, lines and labels drawn after it. */
const TOOLTIP_LAYER = { zIndex: 20 };

const REFERENCE = { stroke: "var(--muted-foreground)", strokeWidth: 1.5, strokeDasharray: "6 4", ifOverflow: "extendDomain" as const };

function TimeChart({ buckets, series, period, average }: { buckets: Bucket[]; series: Series[]; period: Period; average: number | null }) {
  // Bars are drawn in minutes; the tooltip reads the exact times (`ms`), so its figures add up to the total.
  const rows = buckets.map((b) => ({ label: b.label, title: b.title, total: b.total, ms: b.values, ...Object.fromEntries(series.map((s) => [s.id, minutes(b.values[s.id] ?? 0)])) }));
  const peak = Math.max(...buckets.map((b) => b.total));
  const useHours = peak >= 120 * 60_000;
  const label = axisLabel(useHours);
  // Every label fits on a week or a year; hours and month days show every few.
  const interval = period === "day" ? 2 : period === "month" ? 3 : 0;
  return (
    <div className="space-y-4">
      <div className="h-64 w-full" role="img" aria-label={`Active time ${PER[period]}, stacked by game. The list below has the same figures.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={period === "week" || period === "year" ? "28%" : "18%"}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: "var(--border)" }} tickLine={false} tickMargin={8} interval={interval} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={label} allowDecimals={false} width={40} />
            <Tooltip wrapperStyle={TOOLTIP_LAYER} cursor={{ fill: "var(--secondary)", opacity: 0.6 }} content={(props) => <ChartTooltip {...props} series={series} />} />
            {series.map((s, i) => (
              <Bar
                key={s.id}
                dataKey={s.id}
                name={s.label}
                stackId="time"
                fill={s.color}
                // A thin surface-coloured edge keeps stacked segments apart.
                stroke="var(--card)"
                strokeWidth={1.5}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
            {average !== null && average > 0 && (
              // Drawn after the bars so it runs over them: where each day stood against the period's daily average.
              <ReferenceLine y={minutes(average)} {...REFERENCE} label={<AverageLabel text={`avg ${formatDurationShort(average)}`} />} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Legend">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChartTooltip({ active, payload, series }: TooltipContentProps & { series: Series[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as { title: string; total: number; ms: Record<string, number> };
  const parts = series.filter((s) => (row.ms[s.id] ?? 0) > 0);
  return (
    <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-pop">
      <p className="font-semibold">{row.title}</p>
      <p className="mb-1.5 text-muted-foreground">{formatDuration(row.total)}</p>
      <ul className="space-y-1">
        {[...parts].reverse().map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <span aria-hidden className="size-2 rounded-sm" style={{ background: s.color }} />
            <span className="flex-1 truncate">{s.label}</span>
            <span className="font-mono tabular-nums">{formatDuration(row.ms[s.id])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One series over 30 days: a 2px line over a faint wash, with the average as a dashed line. */
function TrendChart({ points, average }: { points: TrendPoint[]; average: number }) {
  const rows = points.map((p) => ({ label: p.label, title: p.title, total: p.total, value: minutes(p.total) }));
  const useHours = Math.max(...points.map((p) => p.total)) >= 120 * 60_000;
  return (
    <div className="h-56 w-full" role="img" aria-label={`Active time on each of the last 30 days. Daily average ${formatDuration(average)}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 18, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="trend-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: "var(--border)" }} tickLine={false} tickMargin={8} interval={6} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={axisLabel(useHours)} allowDecimals={false} width={40} />
          <Tooltip wrapperStyle={TOOLTIP_LAYER} cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }} content={(props) => <TrendTooltip {...props} />} />
          {average > 0 && <ReferenceLine y={minutes(average)} {...REFERENCE} label={<AverageLabel text={`avg ${formatDurationShort(average)}`} />} />}
          <Area
            type="monotone"
            dataKey="value"
            name="Active time"
            stroke="var(--brand)"
            strokeWidth={2}
            fill="url(#trend-wash)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: "var(--brand)" }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function TrendTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as { title: string; total: number };
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-pop">
      <p className="font-semibold">{row.title}</p>
      <p className="font-mono tabular-nums text-muted-foreground">{row.total > 0 ? formatDuration(row.total) : "Nothing played"}</p>
    </div>
  );
}

/** The whole period split by game in one thin bar, largest first; the list under it gives the names and figures. */
function SplitBar({ summary }: { summary: Summary }) {
  return (
    <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
      {summary.breakdown.map((row) => (
        <span key={row.activity} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: row.ms, flexBasis: 0, minWidth: 3, background: row.color }} />
      ))}
    </div>
  );
}

function Breakdown({ summary }: { summary: Summary }) {
  if (summary.breakdown.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Nothing played in this period.</p>;
  return (
    <div className="space-y-5">
      <SplitBar summary={summary} />
      <ul className="space-y-4">
        {summary.breakdown.map((row) => (
          <li key={row.activity} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: row.color }} />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="flex shrink-0 gap-3 font-mono text-xs tabular-nums text-muted-foreground">
                <span className="text-foreground">{formatDuration(row.ms)}</span>
                <span className="w-9 text-right">{Math.round(row.share * 100)}%</span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${Math.max(row.share * 100, 1)}%`, background: row.color }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PatternsPanel({ summary }: { summary: Summary }) {
  const { patterns } = summary;
  const facts = [
    { label: "Play sessions", value: String(patterns.sessions) },
    { label: "Longest session", value: patterns.longestMs > 0 ? formatDuration(patterns.longestMs) : "—" },
    { label: "Late night (11 PM–5 AM)", value: formatDuration(patterns.lateNightMs) },
    { label: "Busiest hour", value: patterns.peakHour === null ? "—" : hourRangeLabel(patterns.peakHour) },
  ];
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
      {patterns.heatmap && <HourHeatmap heatmap={patterns.heatmap} />}
    </div>
  );
}

/** Steps of one hue, from nothing to the busiest cell. Each cell also says its time in a tooltip. */
const LEVELS = ["bg-secondary", "bg-brand/25", "bg-brand/45", "bg-brand/70", "bg-brand"];

function HourHeatmap({ heatmap }: { heatmap: number[][] }) {
  const max = Math.max(...heatmap.flat());
  const level = (ms: number) => (ms <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((ms / max) * 4)));
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">Time of day</p>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: "2rem repeat(24, minmax(0, 1fr))" }} role="img" aria-label="Active time by weekday and hour of the day">
        {heatmap.map((hours, d) => (
          <div key={d} className="contents">
            <span className="flex items-center text-[10px] text-muted-foreground">{WEEKDAYS[d]}</span>
            {hours.map((ms, h) => (
              <span
                key={h}
                title={`${WEEKDAYS[d]} ${hourRangeLabel(h)}: ${ms > 0 ? formatDuration(ms) : "nothing"}`}
                className={cn("aspect-square rounded-[3px]", LEVELS[level(ms)])}
              />
            ))}
          </div>
        ))}
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center text-[9px] text-muted-foreground">
            {h % 6 === 0 ? hourLabel(h) : ""}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground" aria-hidden>
        <span>Less</span>
        {LEVELS.map((c) => (
          <span key={c} className={cn("size-3 rounded-[3px]", c)} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

function Empty({ since }: { since: number | null }) {
  return (
    <div className="grid h-48 place-items-center rounded-lg border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
      <div className="space-y-2">
        <Hourglass className="mx-auto size-5" aria-hidden />
        <p>{since === null ? "Nothing counted yet. Play a game or a drill and your time shows up here." : "No time in this period."}</p>
      </div>
    </div>
  );
}

const SOURCE_NOTE: Record<DataSource, string> = {
  device: "Saved in this browser only.",
  account: "Saved to your account, from every device you use.",
  "device-offline": "Offline: showing what this device recorded in the last 35 days.",
};

function Footnote({ since, source }: { since: number | null; source: DataSource }) {
  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <p>
        {since !== null && <>Tracking since {fullDate.format(asDate(localDay(since, browserTimeZone())))}. </>}
        Only active time in games and drills counts: menus, paused games, hidden tabs and a minute or more without any input are left out. {SOURCE_NOTE[source]}
      </p>
      <p>
        Want a nudge to rest?{" "}
        <Link href="/settings/screen-time" className="font-medium text-link underline-offset-4 hover:underline">
          Turn on break reminders
        </Link>
        .
      </p>
    </div>
  );
}

function ViewSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading screen time">
      <div className="h-11 w-full max-w-sm animate-pulse rounded-xl bg-secondary" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={cn("h-[6.75rem] animate-pulse rounded-xl bg-secondary", i === 6 && "col-span-2")} />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-secondary" />
    </div>
  );
}
