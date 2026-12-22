"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Brain, Calculator, Puzzle, Swords, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { guestSkillSummaries } from "@/features/offline/lib/guest/progress";
import { computeAllStats as computeAllRecallStats } from "@/features/games/recall/lib/stats";
import { loadHistory as loadRecallHistory } from "@/features/games/recall/lib/storage";
import { computeStats as computeStats2048 } from "@/features/games/game2048/lib/stats";
import { loadGame as load2048Game, loadHistory as load2048History } from "@/features/games/game2048/lib/storage";
import { DIFFICULTY_LABEL } from "@/features/games/sudoku/lib/types";
import { loadGame as loadSudokuGame, loadHistory as loadSudokuHistory } from "@/features/games/sudoku/lib/storage";
import { computeStats as computeQueensStats } from "@/features/games/queens/lib/stats";
import { loadGame as loadQueensGame, loadHistory as loadQueensHistory } from "@/features/games/queens/lib/storage";
import { computeStats as computeZipStats } from "@/features/games/zip/lib/stats";
import { loadGame as loadZipGame, loadHistory as loadZipHistory } from "@/features/games/zip/lib/storage";
import { computeStats as computePatchesStats } from "@/features/games/patches/lib/stats";
import { loadGame as loadPatchesGame, loadHistory as loadPatchesHistory } from "@/features/games/patches/lib/storage";
import { computeStats as computeNbackStats, hubSummary as nbackSummary } from "@/features/games/nback/lib/stats";
import { loadHistory as loadNbackHistory } from "@/features/games/nback/lib/storage";
import { loadStats as loadDuelStats } from "@/features/games/abilityduel/lib/storage";
import { loadStats as loadSprintStats } from "@/features/games/sprintduel/lib/storage";
import { loadMinesweeperStats } from "@/features/games/minesweeper/lib/stats";
import { loadGomokuStats } from "@/features/games/gomoku/lib/stats";
import { loadDotsStats } from "@/features/games/dotsboxes/lib/stats";
import { LEVELS as MINE_LEVELS } from "@/features/games/minesweeper/lib/engine";
import { loadGuestData } from "@/features/offline/lib/guest/storage";
import { CATEGORIES, isCategoryId, type CategoryId, type HubItem } from "@/features/home/lib/categories";
import { INITIAL_RATING } from "@/features/rating/lib/elo";
import { loadRatings } from "@/features/rating/lib/storage";
import type { Skill } from "@/features/skills/lib/types";
import type { SkillSummary } from "@/features/progress/server/progress-queries";
import { accentStyle } from "@/components/common/accent-tile";
import { loadHomeLayout, subscribeHomeLayout } from "@/lib/app-preferences";
import { loadRecent, recordRecent } from "@/features/home/lib/recent";

/** A game that is announced but not built: the same card shape, marked "Coming soon", and not a link. */
function ComingSoonCard({ item }: { item: HubItem }) {
  return (
    <div aria-disabled="true" style={accentStyle(item.accent)} className="flex flex-col rounded-2xl bg-card p-5 text-left opacity-70">
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-md bg-background/70 px-2 py-1 font-label text-[10px] font-bold uppercase leading-none text-[var(--accent)]">Coming soon</span>
      </span>
      <span className="mt-6 block">
        <span className="block font-display text-5xl uppercase leading-[0.92]">{item.title}</span>
        <span className="mt-2 line-clamp-2 sm:min-h-[2.6em] font-label text-[11px] font-medium uppercase leading-snug text-muted-foreground sm:text-[10px]">{item.tagline}</span>
      </span>
    </div>
  );
}

/** A card on the hub: a skill or a game, with its rating. Each one opens its own page. */
function HubCard({ item, rating, progress, due = 0 }: { item: HubItem; rating: number; progress?: string; due?: number }) {
  return (
    <Link
      href={item.href}
      // Skill and game pages are cheap to render (games run in the browser), so the whole page is fetched ahead and a tap opens it at once.
      prefetch
      data-accent-host
      style={accentStyle(item.accent)}
      className={cn(
        "group flex flex-col rounded-2xl bg-card p-5 text-left transition-colors duration-150",
        // No lift or glow: only a slight lightening for a mouse, and a quick press shade for a finger.
        "[@media(hover:hover)]:hover:bg-secondary active:bg-secondary",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      )}
    >
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-md bg-background/70 px-2 py-1 font-label text-[10px] font-bold leading-none text-muted-foreground">
          Rating: <span className="tabular-nums text-[var(--accent)]">{rating.toLocaleString()}</span>
        </span>
        {due > 0 && <span className="rounded-md bg-warning-soft px-2 py-1 font-label text-[10px] font-bold leading-none text-warning">{due} DUE</span>}
      </span>
      <span className="mt-6 block">
        <span className="flex items-center justify-between gap-2">
          <span className="block font-display text-5xl uppercase leading-[0.92]">{item.title}</span>
          <span aria-hidden className="shrink-0 text-[9px] leading-none text-[var(--accent)]">▶</span>
        </span>
        <span className="mt-2 line-clamp-2 sm:min-h-[2.6em] font-label text-[11px] font-medium uppercase leading-snug text-muted-foreground sm:text-[10px]">{item.tagline}</span>
        {progress && <span className="mt-1 block font-label text-[10px] font-semibold tabular-nums text-muted-foreground/80">{progress}</span>}
      </span>
    </Link>
  );
}

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = { math: Calculator, memory: Brain, puzzle: Puzzle, strategy: Swords };
const TAB_STORAGE_KEY = "mathz:hub-tab";

/** The four category tiles. The selected one is filled with its colour and ringed; the label sits under it. */
function CategoryTabs({ selected, onSelect }: { selected: CategoryId; onSelect: (id: CategoryId) => void }) {
  return (
    <div role="tablist" aria-label="Categories" className="grid grid-cols-4 gap-3 sm:gap-5">
      {CATEGORIES.map((category) => {
        const active = category.id === selected;
        const Icon = CATEGORY_ICONS[category.id];
        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            id={`tab-${category.id}`}
            aria-selected={active}
            aria-controls="hub-panel"
            onClick={() => onSelect(category.id)}
            style={accentStyle(category.accent)}
            className="group flex flex-col items-center gap-2.5 focus-visible:outline-none"
          >
            <span
              className={cn(
                "grid h-[4.25rem] w-full sm:h-20 place-items-center rounded-2xl transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring",
                active ? "bg-[var(--accent)] text-neutral-900 outline outline-1 outline-offset-[3px] outline-[var(--accent)]" : "bg-card text-[var(--accent)] [@media(hover:hover)]:group-hover:bg-secondary"
              )}
            >
              <Icon className="size-7 sm:size-8" aria-hidden />
            </span>
            <span className={cn("font-label text-[10px] font-bold uppercase tracking-wider transition-colors", active ? "text-[var(--accent)]" : "text-muted-foreground")}>{category.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Best results in each game, read from this device after mount (null until then, and when a game has not been played). */
interface GameProgress {
  mindsprint: string | null;
  recall: string | null;
  sudoku: string | null;
  game2048: string | null;
  queens: string | null;
  zip: string | null;
  patches: string | null;
  nback: string | null;
  minesweeper: string | null;
  gomoku: string | null;
  dotsboxes: string | null;
  sprintduel: string | null;
  abilityduel: string | null;
}

/** A note while a game is saved or nothing has been solved yet; null when never played. */
function puzzleProgress(stats: { attempted: number }, unfinished: boolean): string | null {
  if (unfinished) return "Game in progress";
  return stats.attempted > 0 ? "No puzzle solved yet" : null;
}

/** "3 won of 5 played" over a game's per-level records; null when never played. */
function winsSummary(levels: { won: number; drawn: number; lost: number }[]): string | null {
  const won = levels.reduce((n, l) => n + l.won, 0);
  const played = levels.reduce((n, l) => n + l.won + l.drawn + l.lost, 0);
  return played > 0 ? `${won.toLocaleString()} won of ${played.toLocaleString()} played` : null;
}

function duelSummary(): string | null {
  const stats = loadDuelStats();
  return stats.played > 0 ? `${stats.won.toLocaleString()} won of ${stats.played.toLocaleString()} played` : null;
}

/** "Best 26 in 1 min", for the shortest match length played; null when never played. */
function sprintSummary(): string | null {
  const stats = loadSprintStats();
  const best = ([60, 120, 180] as const).filter((s) => stats.best[s] !== undefined).map((s) => `${stats.best[s]} in ${s / 60} min`);
  return best.length > 0 ? `Best ${best[0]}` : null;
}

function minesSummary(store: NonNullable<ReturnType<typeof useLocalStore>>): string | null {
  const stats = loadMinesweeperStats(store);
  const levels = MINE_LEVELS.map((l) => stats[l]);
  const played = levels.reduce((n, l) => n + l.played, 0);
  return played > 0 ? `${levels.reduce((n, l) => n + l.won, 0).toLocaleString()} won of ${played.toLocaleString()} played` : null;
}

function useGameProgress(): GameProgress {
  const store = useLocalStore();
  const [progress, setProgress] = useState<GameProgress>({ mindsprint: null, recall: null, sudoku: null, game2048: null, queens: null, zip: null, patches: null, nback: null, minesweeper: null, gomoku: null, dotsboxes: null, sprintduel: null, abilityduel: null });

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      const recall = computeAllRecallStats(loadRecallHistory(store));
      const longest = (["single", "pair"] as const).filter((m) => recall[m].longestRecalled > 0).map((m) => `${recall[m].longestRecalled} ${m === "single" ? "digits" : "pairs"}`);
      const sudokuGames = loadSudokuHistory(store);
      const unfinished = loadSudokuGame(store);
      const solved = sudokuGames.filter((g) => g.completed).length;
      const games2048 = computeStats2048(load2048History(store));
      const queensSaved = loadQueensGame(store);
      const zipSaved = loadZipGame(store);
      const patchesSaved = loadPatchesGame(store);
      setProgress({
        queens: puzzleProgress(computeQueensStats(loadQueensHistory(store), queensSaved?.difficulty ?? null), queensSaved !== null),
        zip: puzzleProgress(computeZipStats(loadZipHistory(store), zipSaved?.difficulty ?? null), zipSaved !== null),
        patches: puzzleProgress(computePatchesStats(loadPatchesHistory(store), patchesSaved?.difficulty ?? null), patchesSaved !== null),
        nback: nbackSummary(computeNbackStats(loadNbackHistory(store))),
        minesweeper: minesSummary(store),
        gomoku: winsSummary(Object.values(loadGomokuStats(store))),
        dotsboxes: winsSummary(Object.values(loadDotsStats(store))),
        game2048: load2048Game(store) ? "Game in progress" : games2048.gamesPlayed > 0 ? "No score yet" : null,
        sudoku: unfinished ? `${DIFFICULTY_LABEL[unfinished.difficulty]} game in progress` : solved > 0 ? `${solved.toLocaleString()} solved · ${Math.floor((solved * 100) / sudokuGames.length)}% completed` : sudokuGames.length > 0 ? "No puzzle solved yet" : null,
        mindsprint: null,
        sprintduel: sprintSummary(),
        abilityduel: duelSummary(),
        recall: recall.single.sessions + recall.pair.sessions > 0 ? (longest.length > 0 ? `Longest recall ${longest.join(" · ")}` : "No perfect recall yet") : null,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);

  return progress;
}

/** The home screen: four category tabs, each with a card per skill or game. Every card opens its own page; the options live there. */
export default function PracticeHub({
  summaries = null,
}: {
  /** The account's figures as of the last page load; the on-device copy replaces them once it has history. */
  summaries?: Record<Skill, SkillSummary> | null;
}) {
  const store = useLocalStore();
  const searchParams = useSearchParams();
  const progress = useGameProgress();
  const layout = useSyncExternalStore(subscribeHomeLayout, loadHomeLayout, () => "classic" as const);
  const [localSummaries, setLocalSummaries] = useState<Record<Skill, SkillSummary> | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [remembered, setRemembered] = useState<CategoryId | null>(null);

  // A guest's figures are always the device's. An account's are too once the device holds its history.
  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      const data = loadGuestData(store.key);
      if (!store.syncable || Object.keys(data.stats).length > 0) setLocalSummaries(guestSkillSummaries(data));
      setRatings(loadRatings(store));
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);

  // The last tab used lives in localStorage, so it is read after mount; a tab named in the address always wins.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(TAB_STORAGE_KEY);
        if (isCategoryId(saved)) setRemembered(saved);
      } catch {
        // Storage unavailable: start on Math.
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const fromUrl = searchParams.get("tab");
  const selected: CategoryId = isCategoryId(fromUrl) ? fromUrl : (remembered ?? "math");
  const category = CATEGORIES.find((c) => c.id === selected) ?? CATEGORIES[0];

  const select = (id: CategoryId) => {
    setRemembered(id);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, id);
    } catch {
      // Not remembered; the address still carries the tab.
    }
    // replaceState, not push: Back leaves the hub instead of stepping through tabs, and returning from a game lands on this tab.
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  const shown = localSummaries ?? summaries;

  /** One card, the same in both layouts. Opening it is remembered for "Jump back in". */
  const card = (item: HubItem) => {
    if (item.comingSoon) return <ComingSoonCard key={item.ratingKey} item={item} />;
    const summary = item.skill ? shown?.[item.skill] : undefined;
    const gameProgress = item.gameId ? progress[item.gameId] : null;
    const skillProgress = summary && summary.attempts > 0 ? `${summary.attempts.toLocaleString()} answered · ${summary.accuracy}%` : undefined;
    return (
      <div key={item.ratingKey} className="contents" onClickCapture={() => recordRecent(item.ratingKey)}>
        <HubCard item={item} rating={ratings[item.ratingKey] ?? INITIAL_RATING} due={summary?.due ?? 0} progress={gameProgress ?? skillProgress} />
      </div>
    );
  };

  if (layout === "new") return <NewHub card={card} ratings={ratings} />;

  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-1">
      <CategoryTabs selected={selected} onSelect={select} />
      <section id="hub-panel" role="tabpanel" aria-labelledby={`tab-${category.id}`} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">
        {category.items.map(card)}
      </section>
    </div>
  );
}

const ALL_ITEMS = CATEGORIES.flatMap((c) => c.items);

/**
 * The "new" home layout (Settings → Appearance): your rating in each category, the cards you opened last, then every category one
 * after another instead of behind tabs.
 */
function NewHub({ card, ratings }: { card: (item: HubItem) => React.ReactNode; ratings: Record<string, number> }) {
  const [recent, setRecent] = useState<string[]>([]);

  // Kept on this device, so read after mount.
  useEffect(() => {
    const timer = setTimeout(() => setRecent(loadRecent()), 0);
    return () => clearTimeout(timer);
  }, []);

  const recentItems = recent.map((key) => ALL_ITEMS.find((i) => i.ratingKey === key && !i.comingSoon)).filter((i): i is HubItem => i !== undefined);
  // A category's rating is the best of its skills and games that have one yet.
  const categoryRating = (items: HubItem[]) => {
    const values = items.map((i) => ratings[i.ratingKey]).filter((v): v is number => typeof v === "number");
    return values.length > 0 ? Math.max(...values) : INITIAL_RATING;
  };
  const heading = "font-display text-3xl uppercase tracking-wide";

  return (
    <div className="mx-auto max-w-3xl space-y-8 pt-1">
      <section aria-labelledby="hub-ratings">
        <h2 id="hub-ratings" className="sr-only">
          Your ratings
        </h2>
        <ul className="grid grid-cols-4 gap-2 sm:gap-3">
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.id];
            return (
              <li key={c.id}>
                <a href={`#hub-${c.id}`} style={accentStyle(c.accent)} className="flex flex-col items-center gap-1 rounded-2xl bg-card px-1 py-3 text-center transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <Icon aria-hidden className="size-5 text-[var(--accent)]" />
                  <span className="font-display text-2xl leading-none tabular-nums sm:text-3xl">{categoryRating(c.items)}</span>
                  <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{c.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      {recentItems.length > 0 && (
        <section aria-labelledby="hub-recent" className="space-y-3">
          <h2 id="hub-recent" className={heading}>
            Jump back in
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">{recentItems.map(card)}</div>
        </section>
      )}

      {CATEGORIES.map((c) => (
        <section key={c.id} id={`hub-${c.id}`} aria-labelledby={`hub-${c.id}-title`} className="scroll-mt-4 space-y-3">
          <h2 id={`hub-${c.id}-title`} className={heading}>
            {c.label}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">{c.items.map(card)}</div>
        </section>
      ))}
    </div>
  );
}
