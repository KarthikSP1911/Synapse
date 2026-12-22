"use client";

import { useEffect } from "react";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { flushScreenTime, screenTime, setScreenTimeStore } from "@/features/screentime/lib/runtime";
import { BreakToast } from "./break-toast";

/** Saved this often while the page is open, so a crash or a killed tab loses at most this much. */
const SAVE_EVERY_MS = 15_000;
/** Input events are many; one report a second is plenty for a one-minute idle rule. */
const INPUT_THROTTLE_MS = 1000;
const INPUT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Counts screen time for the whole app, with no UI of its own except the break reminder: watches whether the page is
 * shown and whether the player is doing anything, and saves what was counted to the viewer's store. Games and drills
 * say what is being played with `usePlaytime`; everything else counts as the rest of the app.
 */
export function ScreenTimeTracker() {
  const store = useLocalStore();

  useEffect(() => {
    setScreenTimeStore(store);
  }, [store]);

  useEffect(() => {
    const tracker = screenTime();
    tracker.setVisible(document.visibilityState === "visible", Date.now());

    let lastInput = 0;
    const onInput = () => {
      const now = Date.now();
      if (now - lastInput < INPUT_THROTTLE_MS) return;
      lastInput = now;
      tracker.input(now);
    };
    const onVisibility = () => {
      const now = Date.now();
      tracker.setVisible(document.visibilityState === "visible", now);
      if (document.visibilityState === "hidden") flushScreenTime(now);
    };
    const onPageHide = () => flushScreenTime();

    for (const type of INPUT_EVENTS) window.addEventListener(type, onInput, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    const timer = setInterval(() => flushScreenTime(), SAVE_EVERY_MS);
    return () => {
      for (const type of INPUT_EVENTS) window.removeEventListener(type, onInput, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      clearInterval(timer);
      flushScreenTime();
    };
  }, []);

  return <BreakToast />;
}
