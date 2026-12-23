"use client";

import { useEffect, useRef } from "react";

/**
 * The phone's own back (the back button, or the back swipe) on a screen that is not a page of its own: a game's play
 * or results screen, which switches inside one page and so has no history entry to go back to. While `onBack` is
 * given, the phone's back calls it, exactly like the screen's own back or quit control, instead of leaving the page.
 *
 * It uses `CloseWatcher`, the browser's hook for "the user asked to close this" (Android's back button and gesture),
 * so the history is never touched. Only on touch screens; and the Escape key, which the browser also turns into a
 * close request, is left to the screens' own key handlers (otherwise one press would act twice). Browsers without
 * `CloseWatcher` (Safari, Firefox) keep their usual back, which leaves the screen through the history.
 */

/** When the Escape key was last pressed, so the close request it also makes is told apart from the phone's back. */
let lastEscape = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") lastEscape = performance.now();
    },
    { capture: true }
  );
}
/** A close request this soon after Escape came from the key. */
const ESCAPE_WINDOW_MS = 100;

interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy(): void;
}

type CloseWatcherConstructor = new () => CloseWatcherLike;

export function usePhoneBack(onBack: (() => void) | null | undefined): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  const enabled = !!onBack;

  useEffect(() => {
    if (!enabled) return;
    const Watcher = (window as Window & { CloseWatcher?: CloseWatcherConstructor }).CloseWatcher;
    if (!Watcher || !window.matchMedia("(pointer: coarse)").matches) return;

    let alive = true;
    let watcher: CloseWatcherLike | null = null;
    const arm = () => {
      if (!alive) return;
      try {
        watcher = new Watcher();
      } catch {
        // The browser refused one more watcher: the phone's back works as usual.
        watcher = null;
        return;
      }
      watcher.onclose = () => {
        watcher = null;
        if (performance.now() - lastEscape > ESCAPE_WINDOW_MS) latest.current?.();
        // A back that only opened a dialog stays on this screen: the next back is ours again.
        setTimeout(arm, 0);
      };
    };
    arm();
    return () => {
      alive = false;
      watcher?.destroy();
    };
  }, [enabled]);
}
