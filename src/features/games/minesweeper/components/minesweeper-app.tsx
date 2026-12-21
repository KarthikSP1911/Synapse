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

const LONG_PRESS_MS = 400;
const nowMs = (): number => Date.now();
/** Number colours, 1 to 8. */
const NUMBER_COLOURS = ["", "text-sky-400", "text-emerald-400", "text-rose-400", "text-indigo-400", "text-amber-500", "text-teal-400", "text-foreground", "text-muted-foreground"];

/** Minesweeper: tap to open, flag mode (or long-press / right-click) to flag, tap a satisfied number to open its neighbours. */
export default function MinesweeperApp() {
  const store = useLocalStore();
  const [view, setView] = useState<"setup" | "playing">("setup");
  const [level, setLevel] = useState<Level>("beginner");
  const [game, setGame] = useState<Game>(() => newGame("beginner"));
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [newBest, setNewBest] = useState(false);
  const startedAt = useRef<number | null>(null);
  const recorded = useRef(false);
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; fired: boolean }>({ timer: null, fired: false });

  usePlayFocus(view === "playing");

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => setStats(loadMinesweeperStats(store)), 0);
    return () => clearTimeout(timer);
  }, [store]);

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

  const apply = (next: Game) => {
    if (next === game) return;
    if (game.status === "ready" && next.status === "playing") startedAt.current = nowMs();
    setGame(next);
    finish(next);
  };

  const start = (lvl: Level) => {
    setView("playing");
    setLevel(lvl);
    setGame(newGame(lvl));
    setElapsed(0);
    setNewBest(false);
    startedAt.current = null;
    recorded.current = false;
  };

  const tap = (i: number) => {
    const cell = game.cells[i];
    if (flagMode && !cell.revealed) return apply(toggleFlag(game, i));
    apply(cell.revealed ? chord(game, i) : reveal(game, i));
  };

  const down = (i: number) => {
    press.current.fired = false;
    press.current.timer = setTimeout(() => {
      press.current.fired = true;
      apply(toggleFlag(game, i));
    }, LONG_PRESS_MS);
  };
  const up = () => {
    if (press.current.timer) clearTimeout(press.current.timer);
    press.current.timer = null;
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
          summary={`${config.label}: ${config.cols} × ${config.rows} squares, ${config.mines} mines. ${s.bestMs === null ? "No best time yet." : `Best time ${formatTime(s.bestMs)}.`} ${s.won} won of ${s.played} played.`}
          rules={
            <>
              <p>Tap to open a square. Numbers count mines in the 8 around it. Open every safe square to win.</p>
              <p>The first tap is safe. Long-press or right-click to flag. Tap a fully flagged number to open its neighbours.</p>
            </>
          }
          startLabel={`Start ${config.label} game`}
          changed={level !== "beginner"}
          onReset={() => setLevel("beginner")}
          onStart={() => start(level)}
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
        onBack={() => setView("setup")}
        onPlayAgain={() => start(level)}
      />
    );
  }

  return (
    <div className="container play-screen touch-none flex flex-col gap-2 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={() => setView("setup")}>
          <ArrowLeft /> Back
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
                onClick={() => {
                  if (press.current.fired) {
                    press.current.fired = false;
                    return;
                  }
                  tap(i);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  apply(toggleFlag(game, i));
                }}
                onPointerDown={() => !cell.revealed && down(i)}
                onPointerUp={up}
                onPointerLeave={up}
                onPointerCancel={up}
                className={cn(
                  "flex items-center justify-center overflow-hidden font-bold leading-none",
                  cell.revealed ? "bg-card" : "bg-secondary hover:bg-accent",
                  cell.revealed && cell.mine && game.exploded === i && "bg-destructive/40",
                  bad && "bg-destructive/30"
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
