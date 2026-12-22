"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { GameScreen } from "@/features/games/abilityduel/components/game-screen";
import { SetupScreen } from "@/features/games/abilityduel/components/setup-screen";
import { SummaryScreen } from "@/features/games/abilityduel/components/summary-screen";
import { defaultConfig, type DuelConfig } from "@/features/games/abilityduel/lib/config";
import type { MatchResult, RoundRecord } from "@/features/games/abilityduel/lib/engine";
import { loadSetup, recordMatch, saveSetup, type DuelStats } from "@/features/games/abilityduel/lib/storage";
import { createSoundPlayer } from "@/lib/sound";
import { loadSoundPreference, saveSoundPreference } from "@/lib/sound-preference";
import { usePlaytime } from "@/features/screentime/components/use-playtime";

type View = "setup" | "playing" | "summary";

export default function AbilityDuelApp() {
  const [view, setView] = useState<View>("setup");
  const [config, setConfig] = useState<DuelConfig>(defaultConfig);
  const [playing, setPlaying] = useState<DuelConfig | null>(null);
  const [finished, setFinished] = useState<{ result: MatchResult; records: RoundRecord[]; stats: DuelStats | null } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [sound] = useState(() => createSoundPlayer(true));
  usePlaytime({ activity: "game:abilityduel", active: view === "playing" && !!playing, clocked: true });

  // Settings and the sound choice live in localStorage, so they are read after mount to keep the first render identical on server and client.
  useEffect(() => {
    const timer = setTimeout(() => {
      setConfig(loadSetup());
      const on = loadSoundPreference();
      setSoundOn(on);
      sound.setEnabled(on);
    }, 0);
    return () => clearTimeout(timer);
  }, [sound]);

  useEffect(() => () => sound.close(), [sound]);

  const changeConfig = useCallback((next: DuelConfig) => {
    setConfig(next);
    saveSetup(next);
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

  const start = useCallback(
    (settings: DuelConfig) => {
      // Starting is a tap or key press, the only moment a browser allows sound to begin.
      sound.unlock();
      setPlaying(settings);
      setFinished(null);
      setView("playing");
    },
    [sound]
  );

  const finish = useCallback((result: MatchResult, records: RoundRecord[]) => {
    setFinished({ result, records, stats: recordMatch(result, records) });
    setView("summary");
  }, []);

  if (view === "playing" && playing) {
    return <GameScreen config={playing} sound={sound} soundOn={soundOn} onSoundChange={changeSound} onFinished={finish} onQuit={() => setView("setup")} />;
  }

  if (view === "summary" && finished && playing) {
    return <SummaryScreen result={finished.result} records={finished.records} stats={finished.stats} onReplay={() => start(playing)} onNewSetup={() => setView("setup")} />;
  }

  return (
    <div className="container space-y-6 py-4 sm:py-6">
      <PageHeader accent="abilityduel" title="Ability Duel" description="Race an opponent on GCD, LCM, factors and remainders." />
      <SetupScreen config={config} onChange={changeConfig} onStart={start} />
    </div>
  );
}
