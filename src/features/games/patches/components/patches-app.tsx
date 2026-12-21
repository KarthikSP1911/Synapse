"use client";

import PatchesTutorial from "@/features/games/patches/components/tutorial";
import PuzzleApp from "@/features/games/shared/components/puzzle-app";
import type { PuzzleKit } from "@/features/games/shared/components/puzzle-kit";
import { AssistanceSwitches, GameScreen } from "@/features/games/patches/components/game-screen";
import { freezeForStorage, hasProgress, newGame, remaining, resumeGame, toSessionData } from "@/features/games/patches/lib/game";
import { generatePuzzle, sizeFor } from "@/features/games/patches/lib/generator";
import { scoreGame } from "@/features/games/patches/lib/scoring";
import { computeStats } from "@/features/games/patches/lib/stats";
import { clearGame, loadDifficulty, loadGame, loadHistory, loadSettings, saveDifficulty, saveGame, saveSession, saveSettings } from "@/features/games/patches/lib/storage";
import { syncPatches } from "@/features/games/patches/lib/sync";
import { DEFAULT_SETTINGS, DIFFICULTIES, type GameState, type PatchesSettings, type SessionData } from "@/features/games/patches/lib/types";

const kit: PuzzleKit<GameState, PatchesSettings, SessionData> = {
  accent: "patches",
  tutorialId: "patches",
  name: "Patches",
  noun: "puzzle",
  description: "Split the grid so each patch fits its clue.",
  idPrefix: "pt",
  defaultSettings: DEFAULT_SETTINGS,
  difficultyDescription: {
    easy: "A small board, every clue shows its area.",
    medium: "More shapes to read and clues that say less.",
    hard: "Freeform patches, plain clues and a lookahead or two.",
    expert: "The biggest boards, the least written, chains of deductions.",
  },
  boardLabel: (settings) => Object.fromEntries(DIFFICULTIES.map((d) => [d, `${sizeFor(d, settings.larger)} × ${sizeFor(d, settings.larger)}`])) as Record<(typeof DIFFICULTIES)[number], string>,
  newGame: (difficulty, clientId, now, settings) => newGame(generatePuzzle(difficulty, Math.random, undefined, undefined, settings.larger), clientId, now),
  freeze: freezeForStorage,
  resume: resumeGame,
  hasProgress,
  toSessionData,
  score: scoreGame,
  computeStats,
  progressLabel: (g) => `${remaining(g)} cells left`,
  storage: { loadHistory, saveSession, loadGame, saveGame, clearGame, loadSettings, saveSettings, loadDifficulty, saveDifficulty },
  sync: syncPatches,
  Tutorial: PatchesTutorial,
  PlayScreen: GameScreen,
  Assistance: AssistanceSwitches,
  rules: (
    <>
      <p>Split the grid into patches, one clue in each.</p>
      <p>A number is the area. A symbol is the shape: square, wide, tall or freeform. A dot means any rectangle.</p>
      <p>Drag corner to corner to draw. Drag an edge to resize, draw over to replace, tap to erase.</p>
    </>
  ),
};

export default function PatchesApp() {
  return <PuzzleApp kit={kit} />;
}
