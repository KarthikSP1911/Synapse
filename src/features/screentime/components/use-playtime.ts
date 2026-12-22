"use client";

import { useEffect, useRef } from "react";
import type { ActivityId } from "@/features/screentime/lib/activities";
import { screenTime } from "@/features/screentime/lib/runtime";
import type { PlayHandle } from "@/features/screentime/lib/tracker";

export interface PlaytimeOptions {
  /** What is being played; null while it is not known yet. */
  activity: ActivityId | null;
  /** True from the moment the game, puzzle or drill starts until it has ended. Leaving the screen ends it too. */
  active: boolean;
  /** A paused game counts as the rest of the app, not as play. */
  paused?: boolean;
  /** Runs on its own clock (flashes, a timed round), so it counts without input (up to five minutes). */
  clocked?: boolean;
}

/**
 * Tells Screen time that a game or drill is being played, so its active time counts for it (see
 * `features/screentime/lib/tracker.ts`). Each start is a session of its own.
 */
export function usePlaytime({ activity, active, paused = false, clocked = false }: PlaytimeOptions): void {
  const latest = useRef({ paused, clocked });
  const handle = useRef<PlayHandle | null>(null);

  useEffect(() => {
    latest.current = { paused, clocked };
    handle.current?.update({ paused, clocked }, Date.now());
  }, [paused, clocked]);

  useEffect(() => {
    if (!active || activity === null) return;
    const playing = screenTime().play(activity, latest.current, Date.now());
    handle.current = playing;
    return () => {
      handle.current = null;
      playing.release(Date.now());
    };
  }, [active, activity]);
}
