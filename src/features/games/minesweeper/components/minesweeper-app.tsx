"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Flag, Pickaxe, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";
import { usePlayFocus } from "@/components/layout/use-play-focus";
import { StrategySetup } from "@/features/games/shared/components/strategy-setup";
import { GameResultHero, useShowAfter } from "@/features/games/shared/components/result-hero";
import { RecordBanner } from "@/features/games/shared/components/result-parts";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { chord, flagsLeft, LEVEL_CONFIG, LEVELS, newGame, reveal, toggleFlag, type Game, type Level } from "@/features/games/minesweeper/lib/engine";
import { emptyStats, formatTime, loadMinesweeperStats, recordResult, type Stats } from "@/features/games/minesweeper/lib/stats";
import { clearSavedGame, loadSavedGame, saveGame } from "@/features/games/shared/lib/simple-stats";
import { usePlaytime } from "@/features/screentime/components/use-playtime";
import { usePhoneBack } from "@/components/common/use-phone-back";

/** How long a tap waits for a second one: a double tap flags, a single tap opens. */
const DOUBLE_TAP_MS = 250;
const nowMs = (): number => Date.now();
/** Number colours, 1 to 8. */
const NUMBER_COLOURS = ["", "text-sky-400", "text-emerald-400", "text-rose-400", "text-indigo-400", "text-amber-500", "text-teal-400", "text-foreground", "text-muted-foreground"];

/** A board in progress, as saved for "Save & exit", with the time played so far. */
interface Saved {
  game: Game;
  elapsedMs: number;
}
const SAVE_NAME = "minesweeper";
const isBool = (v: unknown): v is boolean => typeof v === "boolean";

function validateSaved(raw: unknown): Saved | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { game, elapsedMs } = raw as Partial<Saved>;
  if (!game || typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
  const config = LEVEL_CONFIG[game.level];
  if (!LEVELS.includes(game.level) || !config || game.status !== "playing") return null;
  if (game.rows !== config.rows || game.cols !== config.cols || game.mines !== config.mines || game.exploded !== null) return null;
  if (!Array.isArray(game.cells) || game.cells.length !== config.rows * config.cols) return null;
  const cellsOk = game.cells.every((c) => c && isBool(c.mine) && isBool(c.revealed) && isBool(c.flagged) && Number.isInteger(c.adjacent) && c.adjacent >= 0 && c.adjacent <= 8);
  if (!cellsOk || game.cells.filter((c) => c.mine).length !== config.mines) return null;
  return { game, elapsedMs };
}

/**
 * Minesweeper: tap to open, double-tap (or right-click, or flag mode) to flag, tap a satisfied number to open its neighbours.
 * On touch a tap on a closed square waits `DOUBLE_TAP_MS` to see whether a second follows; with a mouse, a click opens at once.
 */
export default function MinesweeperApp() {
  const store = useLocalStore();
  const [view, setView] = useState<"setup" | "playing">("setup");
  const [level, setLevel] = useState<Level>("beginner");
  const [game, setGame] = useState<Game>(() => newGame("beginner"));
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [newBest, setNewBest] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const startedAt = useRef<number | null>(null);
  const recorded = useRef(false);
  // The board as of the latest move, for taps that act after a delay (a render's `game` could be a move behind by then).
  const gameRef = useRef(game);
  const pendingTap = useRef<{ index: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const pointerType = useRef<string>("mouse");

  usePlayFocus(view === "playing");
  usePlaytime({ activity: "game:minesweeper", active: view === "playing" && (game.status === "playing" || game.status === "ready") });

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      setStats(loadMinesweeperStats(store));
      setSaved(loadSavedGame(store, SAVE_NAME, validateSaved));
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);

  // The board in progress is kept after every move, so Back (or closing the tab) can pick it up later. A finished one is not.
  const inProgress = game.status === "playing";
  const playedMs = () => (startedAt.current === null ? 0 : nowMs() - startedAt.current);
  useEffect(() => {
    if (!store || view !== "playing") return;
    if (game.status === "playing") saveGame<Saved>(store, SAVE_NAME, { game, elapsedMs: startedAt.current === null ? 0 : nowMs() - startedAt.current });
    else clearSavedGame(store, SAVE_NAME);
  }, [store, view, game]);

  // The clock runs from the first tap until the game ends.
  useEffect(() => {
    if (game.status !== "playing") return;
    const id = setInterval(() => startedAt.current !== null && setElapsed(nowMs() - startedAt.current), 250);
    return () => clearInterval(id);
  }, [game.status]);

  const finish = useCallback(
    (next: Game) => {
      if ((next.status !== "won" && next.status !== "lost") || recorded.current || !store) return;
      recorded.current = true;
      const ms = startedAt.current === null ? 0 : nowMs() - startedAt.current;
      setElapsed(ms);
      const result = recordResult(store, next.level, next.status === "won", ms);
      setStats(result.stats);
      setNewBest(result.newBest);
    },
    [store]
  );

  useEffect(() => {
    gameRef.current = game;
  }, [game]);
  const clearPendingTap = () => {
    if (pendingTap.current) clearTimeout(pendingTap.current.timer);
    pendingTap.current = null;
  };
  useEffect(() => clearPendingTap, []);

  const apply = (next: Game) => {
    const prev = gameRef.current;
    if (next === prev) return;
    if (prev.status === "ready" && next.status === "playing") startedAt.current = nowMs();
    gameRef.current = next;
    setGame(next);
    finish(next);
  };

  const start = (lvl: Level) => {
    clearPendingTap();
    setView("playing");
    setLevel(lvl);
    setGame(newGame(lvl));
    setElapsed(0);
    setNewBest(false);
    startedAt.current = null;
    recorded.current = false;
  };

  const resume = (from: Saved) => {
    clearPendingTap();
    setLevel(from.game.level);
    setGame(from.game);
    setElapsed(from.elapsedMs);
    setNewBest(false);
    setFlagMode(false);
    // The clock carries on from the time already played.
    startedAt.current = nowMs() - from.elapsedMs;
    recorded.current = false;
    setView("playing");
  };

  const exit = () => {
    clearPendingTap();
    const next = inProgress ? { game, elapsedMs: playedMs() } : null;
    if (store && next) saveGame<Saved>(store, SAVE_NAME, next);
    setSaved(next);
    setView("setup");
  };
  // On the board, the phone's back leaves it like the Back button (the game is kept to resume).
  usePhoneBack(view === "playing" ? exit : null);

  /** What a single tap does: flag in flag mode, otherwise open the square, or its neighbours if it is an open number. */
  const tapNow = (i: number) => {
    const g = gameRef.current;
    const cell = g.cells[i];
    if (flagMode && !cell.revealed) return apply(toggleFlag(g, i));
    apply(cell.revealed ? chord(g, i) : reveal(g, i));
  };

  const tap = (i: number) => {
    const pending = pendingTap.current;
    if (pending) {
      clearPendingTap();
      // The second tap on the same square: flag (or unflag) it.
      if (pending.index === i) {
        if (!gameRef.current.cells[i].revealed) apply(toggleFlag(gameRef.current, i));
        return;
      }
      // A tap somewhere else: the first square's tap was a single one, so it happens now, before this one.
      tapNow(pending.index);
    }
    // Only a closed square, tapped on a touch screen outside flag mode, needs to wait for a possible second tap.
    if (gameRef.current.cells[i].revealed || flagMode || pointerType.current === "mouse") return tapNow(i);
    pendingTap.current = {
      index: i,
      timer: setTimeout(() => {
        pendingTap.current = null;
        tapNow(i);
      }, DOUBLE_TAP_MS),
    };
  };

  const over = game.status === "won" || game.status === "lost";
  const config = LEVEL_CONFIG[level];
  const s = stats[level];
  // A little longer than other games: a loss uncovers every mine, which is worth a look.
  const showResult = useShowAfter(view === "playing" && over, 1200);

  if (view === "setup") {
    return (
      <Page>
        <PageHeader title="Minesweeper" accent="minesweeper" description="Open every safe square. Numbers count nearby mines." />
        <StrategySetup
          groups={[
            {
              label: "Level",
              options: LEVELS.map((l) => ({ id: l, label: LEVEL_CONFIG[l].label, detail: `${LEVEL_CONFIG[l].cols}×${LEVEL_CONFIG[l].rows}`, description: `${LEVEL_CONFIG[l].mines} mines hidden on the board.` })),
              value: level,
              onChange: (v) => setLevel(v as Level),
            },
          ]}
          rules={
            <>
              <p>Tap to open a square. Numbers count mines in the 8 around it. Open every safe square to win.</p>
              <p>The first tap is safe. Double-tap or right-click to flag. Tap a fully flagged number to open its neighbours.</p>
            </>
          }
          startLabel={`Start ${config.label} game`}
          changed={level !== "beginner"}
          onReset={() => setLevel("beginner")}
          onStart={() => start(level)}
          onResume={saved ? () => resume(saved) : undefined}
        />
      </Page>
    );
  }

  if (showResult) {
    return (
      <GameResultHero
        game={{ name: "Minesweeper", accent: "minesweeper" }}
        outcome={game.status === "won" ? "won" : "lost"}
        stats={[
          { label: "Time", value: game.status === "won" ? formatTime(elapsed) : "—" },
          { label: "Best", value: s.bestMs === null ? "—" : formatTime(s.bestMs) },
          { label: "Wins", value: `${s.won}/${s.played}` },
        ]}
        note={
          game.status === "won" && newBest ? (
            <RecordBanner>New best time on {config.label.toLowerCase()}.</RecordBanner>
          ) : (
            <p className="font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">{config.label}</p>
          )
        }
        onBack={exit}
        onPlayAgain={() => start(level)}
      />
    );
  }

  return (
    <div className="container play-screen touch-none flex flex-col gap-2 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={exit}>
          <ArrowLeft /> {inProgress ? "Save & exit" : "Back"}
        </Button>
        <span className="font-display text-xl uppercase tracking-wide">{config.label}</span>
        <Button size="sm" variant="ghost" onClick={() => start(level)}>
          <RotateCcw /> New
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3 font-label text-sm font-semibold tabular-nums">
        <span aria-label="Mines left">💣 {flagsLeft(game)}</span>
        <Button size="sm" variant={flagMode ? "default" : "secondary"} aria-pressed={flagMode} onClick={() => setFlagMode((v) => !v)}>
          {flagMode ? <Flag /> : <Pickaxe />}
          {flagMode ? "Flagging" : "Opening"}
        </Button>
        <span aria-label="Time">⏱ {formatTime(elapsed)}</span>
      </div>

      <div className="play-stage min-h-0 flex-1">
        <div
          role="grid"
          aria-label="Minesweeper board"
          className="grid select-none gap-px rounded-lg bg-border p-px touch-manipulation"
          style={{
            width: `min(100cqw, calc(100cqh * ${config.cols} / ${config.rows}))`,
            aspectRatio: `${config.cols} / ${config.rows}`,
            gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
            fontSize: `calc(min(100cqw / ${config.cols}, 100cqh / ${config.rows}) * 0.55)`,
          }}
        >
          {game.cells.map((cell, i) => {
            const bad = game.status === "lost" && cell.flagged && !cell.mine;
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                aria-label={cell.revealed ? (cell.adjacent ? `${cell.adjacent}` : "empty") : cell.flagged ? "flag" : "closed"}
                disabled={over && !cell.revealed}
                onClick={() => tap(i)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  apply(toggleFlag(game, i));
                }}
                onPointerDown={(e) => {
                  pointerType.current = e.pointerType;
                }}
                className={cn(
                  "flex items-center justify-center overflow-hidden font-bold leading-none",
                  // Closed squares are raised and lighter, opened ones sunk to the page colour, so a first tap's opening reads at a glance.
                  bad ? "bg-destructive/30" : cell.revealed && cell.mine && game.exploded === i ? "bg-destructive/40" : cell.revealed ? "ms-open" : "ms-closed"
                )}
              >
                {cell.revealed ? (cell.mine ? "💣" : cell.adjacent > 0 ? <span className={NUMBER_COLOURS[cell.adjacent]}>{cell.adjacent}</span> : null) : cell.flagged ? "🚩" : null}
              </button>
            );
          })}
        </div>
      </div>

      <p role="status" className="text-center font-label text-xs text-muted-foreground">
        {game.status === "won" ? "Cleared!" : game.status === "lost" ? "Boom. A mine was opened." : `${s.won} won of ${s.played}${s.bestMs !== null ? ` · best ${formatTime(s.bestMs)}` : ""}`}
      </p>
    </div>
  );
}
