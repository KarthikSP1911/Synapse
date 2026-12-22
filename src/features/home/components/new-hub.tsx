"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Flame, Grid3x3, Hourglass, LayoutGrid, Repeat, Shield, Store, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccentTile, accentStyle } from "@/components/common/accent-tile";
import { useLocalStore, useViewerInfo } from "@/features/auth/components/viewer-provider";
import { useStreak, type StreakSource } from "@/features/progress/components/use-streak";
import { CoinIcon, formatCoins } from "@/features/rewards/components/coin-icon";
import { useWallet } from "@/features/rewards/components/use-wallet";
import { CATEGORIES, type HubItem } from "@/features/home/lib/categories";
import { loadRecent } from "@/features/home/lib/recent";
import { INITIAL_RATING } from "@/features/rating/lib/elo";
import type { SkillSummary } from "@/features/progress/server/progress-queries";
import { browserTimeZone } from "@/features/progress/lib/streak";
import { loadDeviceScreenTime } from "@/features/screentime/lib/storage";
import { formatDurationShort } from "@/features/screentime/lib/summary";
import { localDay } from "@/features/screentime/lib/zone";
import { SKILL_META } from "@/features/skills/lib/meta";
import { skillHref } from "@/features/skills/lib/routes";
import type { Skill } from "@/features/skills/lib/types";

const ALL_ITEMS = CATEGORIES.flatMap((c) => c.items);
const PLAYABLE = ALL_ITEMS.filter((i) => !i.comingSoon);

/** A section title: small capitals with a hairline running to the edge, and optional controls after it. */
function SectionLabel({ id, children, after }: { id: string; children: React.ReactNode; after?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <h2 id={id} className="shrink-0 font-label text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {children}
      </h2>
      <span aria-hidden className="h-px flex-1 bg-border" />
      {after}
    </div>
  );
}

/** Previous / next for a sideways row, for a mouse (touch screens swipe, and do not show these). */
function RailButtons({ rail, label }: { rail: React.RefObject<HTMLDivElement | null>; label: string }) {
  const step = (direction: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };
  const button = "grid size-8 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";
  return (
    <span className="hidden gap-2 [@media(hover:hover)]:flex">
      <button type="button" onClick={() => step(-1)} aria-label={`Scroll ${label} back`} className={button}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <button type="button" onClick={() => step(1)} aria-label={`Scroll ${label} on`} className={button}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/** A pill at the top: one figure and its icon. */
function Chip({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-card px-4 font-mono text-sm font-semibold tabular-nums transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      {children}
    </Link>
  );
}

/** Today's active time saved on this device (null before it has been read). */
function useTodayOnDevice(): number | null {
  const store = useLocalStore();
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      const zone = browserTimeZone();
      const today = localDay(Date.now(), zone);
      setMs(loadDeviceScreenTime(store.key).records.reduce((sum, r) => (localDay(r.hourStart, zone) === today ? sum + r.activeMs : sum), 0));
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);
  return ms;
}

/**
 * The streak as a chip. A guest's days are in this browser; an account's come from the server (`source`), and without
 * them the chip is left out rather than showing a streak that only knows this device.
 */
function StreakChip({ source }: { source: StreakSource | null }) {
  const viewer = useViewerInfo();
  const { summary, current } = useStreak(source ?? {});
  if (viewer.kind === "user" && source === null) return null;
  const label = summary ? `${current}-day streak${summary.todayDone ? ", extended today" : ""}` : "Streak";
  return (
    <div role="listitem" className="contents">
      <Chip href="/profile" label={label}>
        <Flame className={cn("size-5", current > 0 ? "fill-warning/25 text-warning" : "text-muted-foreground")} aria-hidden />
        {summary ? current : "…"}
      </Chip>
    </div>
  );
}

/** A tile in the row of shortcuts: an icon, a big title, a line under it. */
function FeatureCard({ href, icon: Icon, title, line, tone, className, small = false }: { href: string; icon: LucideIcon; title: string; line: string; tone: string; className?: string; small?: boolean }) {
  return (
    <Link
      href={href}
      style={{ "--tone": tone } as React.CSSProperties}
      className={cn(
        "group flex shrink-0 snap-start rounded-2xl border border-border bg-card transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        small ? "h-[4.75rem] w-44 items-center gap-3 px-3.5 sm:w-full" : "h-40 w-40 flex-col justify-between p-4 sm:w-auto sm:min-w-40 sm:flex-1",
        className
      )}
    >
      {small ? (
        <>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl text-[var(--tone)]" style={{ backgroundColor: `color-mix(in srgb, var(--tone) 16%, transparent)` }}>
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-xl uppercase leading-none">{title}</span>
            <span className="mt-1 block truncate font-label text-[11px] font-semibold text-muted-foreground">{line}</span>
          </span>
        </>
      ) : (
        <>
          <span className="flex items-start justify-between">
            <span className="grid size-11 place-items-center rounded-xl text-[var(--tone)]" style={{ backgroundColor: `color-mix(in srgb, var(--tone) 16%, transparent)` }}>
              <Icon className="size-6" aria-hidden />
            </span>
            <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
          <span>
            <span className="block font-display text-3xl uppercase leading-[0.9]">{title}</span>
            <span className="mt-1.5 block font-label text-xs font-semibold tabular-nums text-muted-foreground">{line}</span>
          </span>
        </>
      )}
    </Link>
  );
}

/** A recently played skill or game: big title, rating, and its tile. `big` fills two rows of the grid. */
function RecentCard({ item, rating, big = false, onOpen }: { item: HubItem; rating: number; big?: boolean; onOpen: () => void }) {
  return (
    <Link
      href={item.href}
      prefetch
      data-accent-host
      onClick={onOpen}
      style={accentStyle(item.accent)}
      className={cn(
        "group relative flex flex-col justify-end overflow-hidden rounded-2xl bg-card p-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5",
        // The small cards keep their title clear of the tile in the corner.
        big ? "row-span-2 min-h-[16rem]" : "min-h-[7.5rem] pt-14 sm:pt-5"
      )}
    >
      {/* `.accent-tile` positions itself, so a wrapper places it in the corner. */}
      <span aria-hidden className={cn("absolute right-3 top-3 origin-top-right sm:right-4 sm:top-4", big ? "scale-150 sm:right-5 sm:top-5 sm:scale-[1.9]" : "sm:scale-125")}>
        <AccentTile id={item.accent} active />
      </span>
      <span className={cn("block font-display uppercase leading-[0.92]", big ? "text-4xl sm:text-5xl" : "text-[1.35rem] sm:text-3xl")}>{item.title}</span>
      <span className="mt-1.5 flex items-center justify-between gap-2">
        <span className="whitespace-nowrap font-label text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:text-[11px] sm:tracking-[0.14em]">
          Rating <span className="tabular-nums">{rating.toLocaleString()}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}

/** A smaller card in the "More to play" row. */
function MoreCard({ item, rating, onOpen }: { item: HubItem; rating: number; onOpen: () => void }) {
  return (
    <Link
      href={item.href}
      prefetch
      data-accent-host
      onClick={onOpen}
      style={accentStyle(item.accent)}
      className="group flex h-36 w-40 shrink-0 snap-start flex-col justify-between rounded-2xl bg-card p-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <AccentTile id={item.accent} />
      <span>
        <span className="block font-display text-2xl uppercase leading-[0.92]">{item.title}</span>
        <span className="mt-1 block font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Rating <span className="tabular-nums">{rating.toLocaleString()}</span>
        </span>
      </span>
    </Link>
  );
}

/** A row that scrolls sideways on phones, edge to edge, and snaps card by card. */
function Rail({ label, children, railRef }: { label: string; children: React.ReactNode; railRef?: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={railRef} role="list" aria-label={label} className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] sm:-mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  );
}

/**
 * The "new" home layout (Settings → Appearance): your coins, shields and today's time at the top; shortcuts to reviews,
 * screen time and rewards; the games you played last as big cards; the rest in a row to scroll; and every game behind
 * one button.
 */
export function NewHub({
  card,
  ratings,
  summaries,
  streak,
  onOpen,
}: {
  card: (item: HubItem) => React.ReactNode;
  ratings: Record<string, number>;
  summaries: Record<Skill, SkillSummary> | null;
  /** An account's streak days from the server; null for a guest or when they could not be read. */
  streak: StreakSource | null;
  onOpen: (item: HubItem) => void;
}) {
  const { balance, shields, ready } = useWallet();
  const store = useLocalStore();
  const today = useTodayOnDevice();
  const [recent, setRecent] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const moreRail = useRef<HTMLDivElement>(null);

  // Kept on this device, so read after mount.
  useEffect(() => {
    const timer = setTimeout(() => setRecent(loadRecent()), 0);
    return () => clearTimeout(timer);
  }, []);

  const rating = (item: HubItem) => ratings[item.ratingKey] ?? INITIAL_RATING;
  const recentItems = recent.map((key) => PLAYABLE.find((i) => i.ratingKey === key)).filter((i): i is HubItem => i !== undefined).slice(0, 3);
  const more = PLAYABLE.filter((i) => !recentItems.includes(i));

  // The skill with the most reviews waiting is where the Reviews card goes.
  const dueBySkill = summaries ? (Object.entries(summaries) as [Skill, SkillSummary][]).filter(([, s]) => s.due > 0).sort((a, b) => b[1].due - a[1].due) : [];
  const due = dueBySkill.reduce((n, [, s]) => n + s.due, 0);
  const todayLabel = today === null ? "—" : formatDurationShort(today);
  const deviceOnly = store?.syncable ? " on this device" : "";

  return (
    <div className="mx-auto max-w-3xl space-y-8 pt-1 sm:space-y-10">
      {/* Figures */}
      <section aria-label="Your streak, coins, shields and time today">
        <Rail label="Your figures">
          <div role="listitem" className="contents">
            <Chip href="/rewards" label={ready ? `${formatCoins(balance)} coins` : "Coins"}>
              <CoinIcon className="size-5" />
              {ready ? formatCoins(balance) : "…"}
            </Chip>
          </div>
          {/* Just before the shields, which are what keep a streak alive on a missed day. */}
          <StreakChip source={streak} />
          <div role="listitem" className="contents">
            <Chip href="/rewards" label={ready ? `${shields} Streak Shields` : "Streak Shields"}>
              <Shield className="size-5 fill-link/20 text-link" aria-hidden />
              {ready ? shields : "…"}
            </Chip>
          </div>
          <div role="listitem" className="contents">
            <Chip href="/screen-time" label={`Screen time today${deviceOnly}: ${todayLabel}`}>
              <Hourglass className="size-5 text-brand" aria-hidden />
              {todayLabel}
            </Chip>
          </div>
        </Rail>
      </section>

      {/* Shortcuts */}
      <section aria-label="Shortcuts">
        <Rail label="Shortcuts">
          <div role="listitem" className="flex shrink-0 snap-start flex-col gap-2 sm:w-48">
            <FeatureCard small href="/tips" icon={BookOpen} title="Tips" line="Quick tricks" tone="#FFD60A" />
            <FeatureCard small href="/tables" icon={Grid3x3} title="Tables" line="Look them up" tone="#06B6D4" />
          </div>
          <div role="listitem" className="contents">
            <FeatureCard
              href={dueBySkill.length > 0 ? skillHref(dueBySkill[0][0]) : "/progress"}
              icon={Repeat}
              title="Reviews"
              line={summaries === null ? "Spaced repetition" : due > 0 ? `${due} due · ${SKILL_META[dueBySkill[0][0]].title}` : "All caught up"}
              tone="#F97316"
            />
          </div>
          <div role="listitem" className="contents">
            <FeatureCard href="/screen-time" icon={Hourglass} title="Screen time" line={`${todayLabel} today${deviceOnly}`} tone="#A3E635" />
          </div>
          <div role="listitem" className="contents">
            <FeatureCard href="/rewards" icon={Store} title="Rewards" line={ready ? `${formatCoins(balance)} coins to spend` : "Coins & shields"} tone="#A855F7" />
          </div>
        </Rail>
      </section>

      {/* Recently played */}
      {recentItems.length > 0 && (
        <section aria-labelledby="hub-recent" className="space-y-4">
          <SectionLabel id="hub-recent">Recently played</SectionLabel>
          <div className={cn("grid gap-3 sm:gap-4", recentItems.length === 1 ? "grid-cols-1" : "grid-cols-2", recentItems.length === 3 && "grid-rows-2")}>
            {recentItems.map((item, i) => (
              <RecentCard key={item.ratingKey} item={item} rating={rating(item)} big={recentItems.length === 3 && i === 0} onOpen={() => onOpen(item)} />
            ))}
          </div>
        </section>
      )}

      {/* More to play */}
      <section aria-labelledby="hub-more" className="space-y-4">
        <SectionLabel id="hub-more" after={<RailButtons rail={moreRail} label="More to play" />}>
          More to play
        </SectionLabel>
        <Rail label="More to play" railRef={moreRail}>
          {more.map((item) => (
            <div key={item.ratingKey} role="listitem" className="contents">
              <MoreCard item={item} rating={rating(item)} onOpen={() => onOpen(item)} />
            </div>
          ))}
        </Rail>
      </section>

      {/* Everything */}
      <section aria-label="All games" className="space-y-8">
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls="hub-all"
          onClick={() => setShowAll((v) => !v)}
          className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-brand font-label text-sm font-bold uppercase tracking-[0.16em] text-brand-foreground shadow-[0_4px_0_0_color-mix(in_srgb,var(--brand)_55%,black)] transition-transform active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <LayoutGrid className="size-5" aria-hidden />
          {showAll ? "Hide all games" : "All games"}
          <ChevronDown className={cn("size-4 transition-transform", showAll && "rotate-180")} aria-hidden />
        </button>
        {showAll && (
          <div id="hub-all" className="space-y-8">
            {CATEGORIES.map((c) => (
              <section key={c.id} aria-labelledby={`hub-${c.id}-title`} className="space-y-4">
                <SectionLabel id={`hub-${c.id}-title`}>{c.label}</SectionLabel>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">{c.items.map(card)}</div>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
