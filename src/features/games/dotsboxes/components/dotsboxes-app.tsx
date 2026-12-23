"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/layout/page-header";
import { usePlayFocus } from "@/components/layout/use-play-focus";
import { StrategySetup } from "@/features/games/shared/components/strategy-setup";
import { GameResultHero, useShowAfter } from "@/features/games/shared/components/result-hero";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { chooseEdge, DIFFICULTIES, drawEdge, edgeCount, hCount, isOver, newGame, SIZES, winner, type Difficulty, type State } from "@/features/games/dotsboxes/lib/engine";
import { recordGame, type Outcome } from "@/features/games/dotsboxes/lib/stats";
import { clearSavedGame, isCount, loadSavedGame, saveGame } from "@/features/games/shared/lib/simple-stats";
import { usePlaytime } from "@/features/screentime/components/use-playtime";
import { usePhoneBack } from "@/components/common/use-phone-back";
import { botPauseMs } from "@/features/games/shared/lib/bot-pause";

const LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const DESCRIPTION: Record<Difficulty, string> = {
  easy: "Often misses a box. A friendly start.",
  medium: "Takes every box and avoids giving them away.",
  hard: "Searches the endgame for the best line.",
};
const YOU = "#38bdf8";
const CPU = "#f472b6";
const colourOf = (p: 0 | 1 | 2) => (p === 1 ? YOU : p === 2 ? CPU : "currentColor");

/** A game in progress, as saved for "Save & exit". */
interface Saved {
  difficulty: Difficulty;
  game: State;
}
const SAVE_NAME = "dots-and-boxes";
const isOwner = (v: unknown): v is 0 | 1 | 2 => v === 0 || v === 1 || v === 2;

function validateSaved(raw: unknown): Saved | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { difficulty, game } = raw as Partial<Saved>;
  if (!DIFFICULTIES.includes(difficulty as Difficulty) || !game || !SIZES.includes(game.n as (typeof SIZES)[number])) return null;
  const { n, edges, boxes, turn, scores, last } = game;
  if (!Array.isArray(edges) || edges.length !== edgeCount(n) || !edges.every(isOwner)) return null;
  if (!Array.isArray(boxes) || boxes.length !== n * n || !boxes.every(isOwner)) return null;
  if ((turn !== 1 && turn !== 2) || !Array.isArray(scores) || scores.length !== 2 || !scores.every(isCount)) return null;
  if (last !== null && !(Number.isInteger(last) && last >= 0 && last < edgeCount(n))) return null;
  if (scores[0] !== boxes.filter((b) => b === 1).length || scores[1] !== boxes.filter((b) => b === 2).length || isOver(game)) return null;
  return { difficulty: difficulty as Difficulty, game };
}

/** Dots and Boxes against the computer. You are blue and go first; closing a box scores it and gives you another line. */
export default function DotsBoxesApp() {
  const store = useLocalStore();
  const [view, setView] = useState<"setup" | "playing">("setup");
  const [n, setN] = useState<number>(4);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [game, setGame] = useState<State>(() => newGame(4));
  const [saved, setSaved] = useState<Saved | null>(null);
  const recorded = useRef(false);

  usePlayFocus(view === "playing");

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => {
      setSaved(loadSavedGame(store, SAVE_NAME, validateSaved));
    }, 0);
    return () => clearTimeout(timer);
  }, [store]);

  const over = isOver(game);
  // The game in progress is kept after every line, so Back (or closing the tab) can pick it up later. A finished one is not.
  const inProgress = !over && game.edges.some((e) => e !== 0);
  useEffect(() => {
    if (!store || view !== "playing") return;
    if (inProgress) saveGame<Saved>(store, SAVE_NAME, { difficulty, game });
    else clearSavedGame(store, SAVE_NAME);
  }, [store, view, inProgress, game, difficulty]);
  const myTurn = game.turn === 1 && !over;
  usePlaytime({ activity: "game:dotsboxes", active: view === "playing" && !over });
  const showResult = useShowAfter(view === "playing" && over);

  // The computer draws whenever it is its turn (a closed box gives it another line, so this repeats).
  useEffect(() => {
    if (over || game.turn !== 2) return;
    // Its own last line closed a box: the next one follows quickly, like sweeping a chain.
    const followUp = game.last !== null && game.edges[game.last] === 2;
    const moveNumber = game.edges.filter((e) => e === 2).length;
    const timer = setTimeout(() => setGame((g) => (isOver(g) || g.turn !== 2 ? g : drawEdge(g, chooseEdge(g, difficulty)))), botPauseMs("dotsboxes", { moveNumber, followUp }));
    return () => clearTimeout(timer);
  }, [game, over, difficulty]);

  useEffect(() => {
    if (!over || recorded.current || !store) return;
    recorded.current = true;
    const w = winner(game);
    const outcome: Outcome = w === null ? "drawn" : w === 1 ? "won" : "lost";
    recordGame(store, difficulty, outcome, game.scores[0] - game.scores[1]);
  }, [over, game, store, difficulty]);

  const start = (size: number, level: Difficulty) => {
    setView("playing");
    setN(size);
    setDifficulty(level);
    setGame(newGame(size));
    recorded.current = false;
  };

  const resume = (from: Saved) => {
    setN(from.game.n);
    setDifficulty(from.difficulty);
    setGame(from.game);
    recorded.current = false;
    setView("playing");
  };

  const exit = () => {
    setSaved(inProgress ? { difficulty, game } : null);
    setView("setup");
  };
  // On the board, the phone's back leaves it like the Back button (the game is kept to resume).
  usePhoneBack(view === "playing" ? exit : null);

  const w = winner(game);
  const status = over ? (w === null ? "Draw." : w === 1 ? "You win!" : "The computer wins.") : myTurn ? "Your line" : "Thinking…";
  const pad = 0.35;

  const point = (e: number): { x1: number; y1: number; x2: number; y2: number } => {
    if (e < hCount(n)) {
      const r = Math.floor(e / n);
      const c = e % n;
      return { x1: c, y1: r, x2: c + 1, y2: r };
    }
    const k = e - hCount(n);
    const r = Math.floor(k / (n + 1));
    const c = k % (n + 1);
    return { x1: c, y1: r, x2: c, y2: r + 1 };
  };

  if (view === "setup") {
    return (
      <Page>
        <PageHeader title="Dots and Boxes" accent="dotsboxes" description="Close a box to claim it and go again. Most boxes wins." />
        <StrategySetup
          groups={[
            {
              label: "Difficulty",
              options: DIFFICULTIES.map((d) => ({ id: d, label: LABEL[d], description: DESCRIPTION[d] })),
              value: difficulty,
              onChange: (v) => setDifficulty(v as Difficulty),
            },
            {
              label: "Board",
              options: SIZES.map((size) => ({ id: String(size), label: `${size}×${size}`, detail: `${size * size} boxes` })),
              value: String(n),
              onChange: (v) => setN(Number(v)),
            },
          ]}
          rules={
            <>
              <p>Take turns drawing a line between neighbouring dots. Close a box to claim it and go again. Most boxes wins.</p>
              <p>Tip: drawing a box&apos;s third side hands it to your opponent.</p>
            </>
          }
          startLabel="Start game"
          changed={difficulty !== "medium" || n !== 4}
          onReset={() => {
            setDifficulty("medium");
            setN(4);
          }}
          onStart={() => start(n, difficulty)}
          onResume={saved ? () => resume(saved) : undefined}
        />
      </Page>
    );
  }

  if (showResult) {
    return (
      <GameResultHero
        game={{ name: "Dots and Boxes", accent: "dotsboxes" }}
        outcome={w === null ? "draw" : w === 1 ? "won" : "lost"}
        sides={[
          { label: "You", value: game.scores[0] },
          { label: "Computer", value: game.scores[1] },
        ]}
        note={<p className="font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">{LABEL[difficulty]} · {n}×{n} board</p>}
        onBack={exit}
        onPlayAgain={() => start(n, difficulty)}
      />
    );
  }

  return (
    <div className="container play-screen touch-none flex flex-col gap-2 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={exit}>
          <ArrowLeft /> {inProgress ? "Save & exit" : "Back"}
        </Button>
        <span className="font-display text-xl uppercase tracking-wide">Dots and Boxes</span>
        <Button size="sm" variant="ghost" onClick={() => start(n, difficulty)}>
          <RotateCcw /> New
        </Button>
      </div>

      <div className="flex items-center justify-between font-label text-sm font-semibold tabular-nums">
        <span style={{ color: YOU }}>You {game.scores[0]}</span>
        <span role="status" className="text-foreground">
          {status}
        </span>
        <span style={{ color: CPU }}>Computer {game.scores[1]}</span>
      </div>

      <div className="play-stage min-h-0 flex-1">
        <svg viewBox={`${-pad} ${-pad} ${n + 2 * pad} ${n + 2 * pad}`} className="play-square aspect-square touch-manipulation text-border" role="group" aria-label="Dots and Boxes board">
          {game.boxes.map((owner, b) => owner !== 0 && <rect key={b} x={b % n + 0.08} y={Math.floor(b / n) + 0.08} width={0.84} height={0.84} rx={0.08} fill={colourOf(owner)} opacity={0.35} />)}
          {game.edges.map((owner, e) => {
            const { x1, y1, x2, y2 } = point(e);
            return (
              <g key={e}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colourOf(owner)} strokeWidth={owner === 0 ? 0.05 : 0.11} strokeLinecap="round" opacity={owner === 0 ? 0.5 : 1} strokeDasharray={owner === 0 ? "0.04 0.1" : undefined} />
                {game.last === e && <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r={0.06} fill="#fff" />}
                {owner === 0 && (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="transparent"
                    strokeWidth={0.42}
                    strokeLinecap="round"
                    role="button"
                    aria-label={`line ${e + 1} of ${edgeCount(n)}`}
                    className={myTurn ? "cursor-pointer" : ""}
                    onClick={() => myTurn && setGame((g) => (g.turn === 1 && !isOver(g) ? drawEdge(g, e) : g))}
                  />
                )}
              </g>
            );
          })}
          {Array.from({ length: (n + 1) * (n + 1) }, (_, i) => (
            <circle key={i} cx={i % (n + 1)} cy={Math.floor(i / (n + 1))} r={0.075} fill="currentColor" className="text-foreground" />
          ))}
        </svg>
      </div>
    </div>
  );
}
