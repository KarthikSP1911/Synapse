"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/layout/page-header";
import { usePlayFocus } from "@/components/layout/use-play-focus";
import { StrategySetup } from "@/features/games/shared/components/strategy-setup";
import { GameResultHero, useShowAfter } from "@/features/games/shared/components/result-hero";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { chooseMove, DIFFICULTIES, emptyBoard, isFull, other, place, SIZE, winningLine, type Board, type Difficulty, type Stone } from "@/features/games/gomoku/lib/engine";
import { emptyStats, loadGomokuStats, recordGame, type Outcome, type Stats } from "@/features/games/gomoku/lib/stats";
import { clearSavedGame, loadSavedGame, saveGame } from "@/features/games/shared/lib/simple-stats";
import { usePlaytime } from "@/features/screentime/components/use-playtime";
import { usePhoneBack } from "@/components/common/use-phone-back";
import { botPauseMs } from "@/features/games/shared/lib/bot-pause";

const LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const DESCRIPTION: Record<Difficulty, string> = {
  easy: "Makes the odd mistake. A friendly start.",
  medium: "Blocks your lines and builds its own.",
  hard: "Looks one reply ahead. Tough to beat.",
};
/** Pause before the computer answers, so the move is seen to happen. */
/** Star points of a 15 x 15 board. */
const STARS = [3, 7, 11].flatMap((r) => [3, 7, 11].map((c) => r * SIZE + c));

interface Game {
  board: Board;
  /** Every move in order, by cell index. Black is the first mover. */
  moves: number[];
  turn: Stone;
  result: { winner: Stone | null; line: number[] } | null;
}

const fresh = (): Game => ({ board: emptyBoard(), moves: [], turn: 1, result: null });

function play(game: Game, index: number): Game {
  const board = place(game.board, index, game.turn);
  const line = winningLine(board, index);
  const result = line ? { winner: game.turn, line } : isFull(board) ? { winner: null, line: [] } : null;
  return { board, moves: [...game.moves, index], turn: other(game.turn), result };
}

/** A game in progress, as saved for "Save & exit": the choices and the moves, replayed to rebuild the board. */
interface Saved {
  difficulty: Difficulty;
  mine: Stone;
  moves: number[];
}
const SAVE_NAME = "gomoku";

const replay = (moves: number[]): Game => moves.reduce<Game>((acc, m) => play(acc, m), fresh());

function validateSaved(raw: unknown): Saved | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { difficulty, mine, moves } = raw as Partial<Saved>;
  if (!DIFFICULTIES.includes(difficulty as Difficulty) || (mine !== 1 && mine !== 2) || !Array.isArray(moves) || moves.length === 0) return null;
  if (!moves.every((m) => Number.isInteger(m) && m >= 0 && m < SIZE * SIZE) || new Set(moves).size !== moves.length) return null;
  // A finished game is not resumed; the board must also replay without a win part-way through.
  const game = replay(moves);
  if (game.result || game.moves.length !== moves.length) return null;
  return { difficulty: difficulty as Difficulty, mine, moves };
}

/** Gomoku against the computer: you choose the colour (black moves first), the level, and can take moves back. */
export default function GomokuApp() {
  const store = useLocalStore();
  const [view, setView] = useState<"setup" | "playing">("setup");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [mine, setMine] = useState<Stone>(1);
  const [game, setGame] = useState<Game>(fresh);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [saved, setSaved] = useState<Saved | null>(null);
  const recorded = useRef(false);

  usePlayFocus(view === "playing");
  usePlaytime({ activity: "game:gomoku", active: view === "playing" && !game.result });

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      setStats(loadGomokuStats(store));
      setSaved(loadSavedGame(store, SAVE_NAME, validateSaved));
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);

  // The game in progress is kept after every move, so Back (or closing the tab) can pick it up later. A finished game is not.
  const inProgress = !game.result && game.moves.length > 0;
  useEffect(() => {
    if (!store || view !== "playing") return;
    if (inProgress) saveGame<Saved>(store, SAVE_NAME, { difficulty, mine, moves: game.moves });
    else clearSavedGame(store, SAVE_NAME);
  }, [store, view, inProgress, game.moves, difficulty, mine]);

  const myTurn = game.turn === mine && !game.result;
  const showResult = useShowAfter(view === "playing" && !!game.result);

  // The computer moves whenever it is its turn, after a short, varied pause, as a person would.
  useEffect(() => {
    if (game.result || game.turn === mine) return;
    const timer = setTimeout(() => setGame((g) => (g.result || g.turn === mine ? g : play(g, chooseMove(g.board, g.turn, difficulty)))), botPauseMs("gomoku", { moveNumber: Math.floor(game.moves.length / 2) }));
    return () => clearTimeout(timer);
  }, [game, mine, difficulty]);

  // A finished game is counted once.
  useEffect(() => {
    if (!game.result || recorded.current || !store) return;
    recorded.current = true;
    const outcome: Outcome = game.result.winner === null ? "drawn" : game.result.winner === mine ? "won" : "lost";
    setStats(recordGame(store, difficulty, outcome, game.moves.filter((_, i) => (i % 2 === 0) === (mine === 1)).length));
  }, [game, store, difficulty, mine]);

  const start = useCallback((colour: Stone, level: Difficulty) => {
    setView("playing");
    setMine(colour);
    setDifficulty(level);
    setGame(fresh());
    recorded.current = false;
  }, []);

  const resume = (from: Saved) => {
    setMine(from.mine);
    setDifficulty(from.difficulty);
    setGame(replay(from.moves));
    recorded.current = false;
    setView("playing");
  };

  const exit = () => {
    setSaved(inProgress ? { difficulty, mine, moves: game.moves } : null);
    setView("setup");
  };
  // On the board, the phone's back leaves it like the Back button (the game is kept to resume).
  usePhoneBack(view === "playing" ? exit : null);

  const undo = () => {
    // Back to the player's turn: takes back the computer's reply and the player's move before it. Not after the game has ended and been counted.
    setGame((g) => {
      if (g.moves.length === 0 || g.result) return g;
      const keep = g.moves.slice();
      do keep.pop();
      while (keep.length > 0 && (keep.length % 2 === 0 ? 1 : 2) !== mine);
      return keep.reduce<Game>((acc, m) => play(acc, m), fresh());
    });
  };

  const last = game.moves[game.moves.length - 1];
  const winSet = useMemo(() => new Set(game.result?.line ?? []), [game.result]);
  const s = stats[difficulty];
  const status = game.result ? (game.result.winner === null ? "Draw." : game.result.winner === mine ? "You win!" : "The computer wins.") : myTurn ? "Your move" : "Thinking…";

  if (view === "setup") {
    return (
      <Page>
        <PageHeader title="Gomoku" accent="gomoku" description="Get five in a row before the computer." />
        <StrategySetup
          groups={[
            {
              label: "Difficulty",
              options: DIFFICULTIES.map((d) => ({ id: d, label: LABEL[d], description: DESCRIPTION[d] })),
              value: difficulty,
              onChange: (v) => setDifficulty(v as Difficulty),
            },
            {
              label: "You play",
              options: [
                { id: "1", label: "Black", detail: "Moves first", description: "You open in the centre." },
                { id: "2", label: "White", detail: "Moves second", description: "The computer opens and you answer." },
              ],
              value: String(mine),
              onChange: (v) => setMine(v === "2" ? 2 : 1),
            },
          ]}
          rules={
            <>
              <p>Take turns placing stones. Five in a row, any direction, wins.</p>
              <p>Tip: an open four can&apos;t be stopped. Undo takes back your move and the reply.</p>
            </>
          }
          startLabel="Start game"
          changed={difficulty !== "medium" || mine !== 1}
          onReset={() => {
            setDifficulty("medium");
            setMine(1);
          }}
          onStart={() => start(mine, difficulty)}
          onResume={saved ? () => resume(saved) : undefined}
        />
      </Page>
    );
  }

  if (showResult && game.result) {
    const myMoves = game.moves.filter((_, i) => (i % 2 === 0) === (mine === 1)).length;
    return (
      <GameResultHero
        game={{ name: "Gomoku", accent: "gomoku" }}
        outcome={game.result.winner === null ? "draw" : game.result.winner === mine ? "won" : "lost"}
        stats={[
          { label: "Your moves", value: myMoves },
          { label: "Level", value: LABEL[difficulty] },
          { label: "Wins", value: s.won },
        ]}
        note={<p className="font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">Playing {mine === 1 ? "black" : "white"}</p>}
        onBack={exit}
        onPlayAgain={() => start(mine, difficulty)}
      />
    );
  }

  return (
    <div className="container play-screen touch-none flex flex-col gap-2 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={exit}>
          <ArrowLeft /> {inProgress ? "Save & exit" : "Back"}
        </Button>
        <span className="font-display text-xl uppercase tracking-wide">Gomoku · {LABEL[difficulty]}</span>
        <div className="flex">
          <Button size="sm" variant="ghost" onClick={undo} disabled={game.moves.length === 0 || !!game.result}>
            <Undo2 /> Undo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => start(mine, difficulty)}>
            <RotateCcw /> New
          </Button>
        </div>
      </div>

      <div className="play-stage min-h-0 flex-1">
        <svg viewBox={`-0.6 -0.6 ${SIZE - 1 + 1.2} ${SIZE - 1 + 1.2}`} className="play-square aspect-square touch-manipulation rounded-lg bg-[#d9a95b]" role="grid" aria-label="Gomoku board">
          {Array.from({ length: SIZE }, (_, i) => (
            <g key={i} stroke="#5b3a12" strokeWidth={0.04}>
              <line x1={0} y1={i} x2={SIZE - 1} y2={i} />
              <line x1={i} y1={0} x2={i} y2={SIZE - 1} />
            </g>
          ))}
          {STARS.map((i) => (
            <circle key={i} cx={i % SIZE} cy={Math.floor(i / SIZE)} r={0.09} fill="#5b3a12" />
          ))}
          {game.board.map((p, i) => {
            const x = i % SIZE;
            const y = Math.floor(i / SIZE);
            return (
              <g key={i}>
                {p !== 0 && (
                  <>
                    <circle cx={x} cy={y} r={0.43} fill={p === 1 ? "#111" : "#f5f5f4"} stroke={winSet.has(i) ? "#ef4444" : "#111"} strokeWidth={winSet.has(i) ? 0.12 : 0.03} />
                    {i === last && <circle cx={x} cy={y} r={0.12} fill="#ef4444" />}
                  </>
                )}
                {p === 0 && (
                  <rect
                    x={x - 0.5}
                    y={y - 0.5}
                    width={1}
                    height={1}
                    fill="transparent"
                    role="gridcell"
                    aria-label={`row ${y + 1}, column ${x + 1}`}
                    className={myTurn ? "cursor-pointer" : ""}
                    onClick={() => myTurn && setGame((g) => (g.turn === mine && !g.result ? play(g, i) : g))}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <p role="status" className="text-center font-label text-sm font-semibold">
        {status}
      </p>
    </div>
  );
}
