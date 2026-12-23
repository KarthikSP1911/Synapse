"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { GameScreen, type FinishedSprint } from "@/features/games/sprintduel/components/game-screen";
import { SetupScreen } from "@/features/games/sprintduel/components/setup-screen";
import { SummaryScreen, type SprintResult } from "@/features/games/sprintduel/components/summary-screen";
import { expectedScore, performance, score, type MatchSeconds } from "@/features/games/sprintduel/lib/engine";
import { levelFor } from "@/features/games/sprintduel/lib/questions";
import { loadSeconds, loadStats, loadTimes, recordMatch, recordTimes, saveSeconds, type SprintStats } from "@/features/games/sprintduel/lib/storage";
import { INITIAL_RATING } from "@/features/rating/lib/elo";
import { loadRatings, recordRating } from "@/features/rating/lib/storage";
import { createSoundPlayer } from "@/lib/sound";
import { loadSoundPreference, saveSoundPreference } from "@/lib/sound-preference";
import { usePlaytime } from "@/features/screentime/components/use-playtime";

/** Where the rating is kept, the same key the home card reads. */
export const RATING_KEY = "game:sprintduel";

type View = "setup" | "playing" | "summary";

export default function SprintDuelApp() {
  const store = useLocalStore();
  const [view, setView] = useState<View>("setup");
  const [seconds, setSeconds] = useState<MatchSeconds>(60);
  const [rating, setRating] = useState(INITIAL_RATING);
  const [stats, setStats] = useState<SprintStats | null>(null);
  const [result, setResult] = useState<SprintResult | null>(null);
  /** Bumped for each new match, so Play again starts a fresh game screen. */
  const [match, setMatch] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [sound] = useState(() => createSoundPlayer(true));
  usePlaytime({ activity: "game:sprintduel", active: view === "playing", clocked: true });

  // The length, record, rating and sound choice live in localStorage, so they are read after mount.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSeconds(loadSeconds());
      setStats(loadStats());
      const on = loadSoundPreference();
      setSoundOn(on);
      sound.setEnabled(on);
    }, 0);
    return () => clearTimeout(timer);
  }, [sound]);

  useEffect(() => {
    if (!store) return;
    const timer = setTimeout(() => setRating(loadRatings(store)[RATING_KEY] ?? INITIAL_RATING), 0);
    return () => clearTimeout(timer);
  }, [store]);

  useEffect(() => () => sound.close(), [sound]);

  const changeSeconds = useCallback((next: MatchSeconds) => {
    setSeconds(next);
    saveSeconds(next);
  }, []);

  const changeSound = useCallback(
    (next: boolean) => {
      setSoundOn(next);
      sound.setEnabled(next);
      saveSoundPreference(next);
      if (next) sound.unlock();
    },
    [sound]
  );

  const start = useCallback(() => {
    // Starting is a tap or key press, the only moment a browser allows sound to begin.
    sound.unlock();
    setResult(null);
    setMatch((n) => n + 1);
    setView("playing");
  }, [sound]);

  const finish = useCallback(
    ({ records, unfinished }: FinishedSprint) => {
      const expected = expectedScore(rating, seconds, [...records.map((r) => r.question), unfinished]);
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      // Rated against a player of the same rating: 0.5 (the expected score) leaves it where it is.
      recordRating(store, RATING_KEY, id, { performance: performance(records, expected), difficulty: 0.5, opponent: rating });
      const after = store ? (loadRatings(store)[RATING_KEY] ?? rating) : rating;
      const points = score(records);
      const recorded = recordMatch(seconds, points);
      // Read before this match's times are added, so it is compared only with earlier ones.
      const past = loadTimes();
      recordTimes(records);
      setStats(recorded.stats);
      setRating(after);
      setResult({ seconds, records, levelIndex: levelFor(rating).index, ratingBefore: rating, ratingAfter: after, expected, newBest: recorded.newBest, best: recorded.stats.best[seconds] ?? points, past });
      setView("summary");
    },
    [rating, seconds, store]
  );

  if (view === "playing") {
    return <GameScreen key={match} seconds={seconds} rating={rating} sound={sound} soundOn={soundOn} onSoundChange={changeSound} onFinished={finish} onQuit={() => setView("setup")} />;
  }

  if (view === "summary" && result) {
    return <SummaryScreen result={result} onReplay={start} onNewSetup={() => setView("setup")} />;
  }

  return (
    <div className="container space-y-6 py-4 sm:py-6">
      <PageHeader accent="sprintduel" title="Sprint Duel" description="Mixed +, −, ×, ÷ against the clock. The level follows your rating." />
      <SetupScreen seconds={seconds} rating={rating} stats={stats} onSeconds={changeSeconds} onStart={start} />
    </div>
  );
}
