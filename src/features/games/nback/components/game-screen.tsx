"use client";

import { CountdownDisplay } from "@/components/common/countdown-display";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { usePlayFocus } from "@/components/layout/use-play-focus";
import { useStudyActivity } from "@/features/timer/components/use-study-activity";
import { Board } from "@/features/games/nback/components/board";
import { Lives } from "@/features/games/nback/components/lives";
import { ResponseBar } from "@/features/games/nback/components/response-bar";
import { useNBackSession } from "@/features/games/nback/components/use-nback-session";
import { activeStreams, sessionTrials, streamMode } from "@/features/games/nback/lib/config";
import { STREAM_KEY, streamForKey } from "@/features/games/nback/lib/keys";
import type { RunnerResult } from "@/features/games/nback/lib/runner";
import { stimulusFor } from "@/features/games/nback/lib/stimuli";
import { LIVES, MIN_SCOREABLE, MODE_LABEL, type NBackConfig } from "@/features/games/nback/lib/types";
import { usePlaytime } from "@/features/screentime/components/use-playtime";
import { usePhoneBack } from "@/components/common/use-phone-back";

const clock = (ms: number): string => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * The play screen: board, hearts, trial counter and the response buttons. On phones it takes the whole screen (the
 * header and tab bar are hidden, see `usePlayFocus`). The screen only shows what the runner reports and forwards
 * presses to it; pausing, quitting and the keyboard are handled here, scoring is not.
 */
export function GameScreen({ config, seed, onFinish, onQuit }: { config: NBackConfig; seed: number; onFinish: (result: RunnerResult) => void; onQuit: () => void }) {
  usePlayFocus(true);
  const session = useNBackSession({ config, seed, onFinish });
  // The study timer waits for this session to end (an unlimited one gets its 3-minute grace); a paused game is a safe point.
  useStudyActivity({ active: true, endless: config.unlimited, paused: session.paused });
  usePlaytime({ activity: "game:nback", active: true, paused: session.paused, clocked: true });
  const { stage, paused, count, view, trial, lives, flash, evaluated, pressedMask, feedback, elapsedMs, pause, resume, respond, finishNow } = session;
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const pausedBeforeQuit = useRef(false);
  const scored = Math.max(0, evaluated - config.n);
  const canFinish = config.unlimited && stage === "running" && scored >= MIN_SCOREABLE;
  const dialogOpen = confirmQuit || confirmFinish;

  const openQuit = useCallback(() => {
    pausedBeforeQuit.current = paused;
    pause();
    setConfirmQuit(true);
  }, [paused, pause]);

  const closeQuit = useCallback(() => {
    setConfirmQuit(false);
    if (!pausedBeforeQuit.current) resume();
  }, [resume]);

  const openFinish = useCallback(() => {
    pausedBeforeQuit.current = paused;
    pause();
    setConfirmFinish(true);
  }, [paused, pause]);

  const closeFinish = useCallback(() => {
    setConfirmFinish(false);
    if (!pausedBeforeQuit.current) resume();
  }, [resume]);

  // The phone's back asks to quit, or closes whichever question is open.
  usePhoneBack(confirmQuit ? closeQuit : confirmFinish ? closeFinish : openQuit);

  // Reloading or closing the tab mid-session would lose it.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Keyboard: A, S and L mark a match (their default actions are cancelled for the whole session), Esc or P pauses.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const stream = streamForKey(event.key);
      if (stream) {
        event.preventDefault();
        // Holding a key repeats it; only the press counts.
        if (event.repeat || dialogOpen || paused || !config.streams[stream]) return;
        respond(stream, event.timeStamp);
        return;
      }
      if (dialogOpen || stage === "finished") return;
      if (event.key === "Escape" || event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (event.repeat) return;
        if (paused) resume();
        else pause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [config.streams, dialogOpen, paused, stage, pause, resume, respond]);

  const lit = stage === "running" && !paused && view.stimulusVisible && trial !== null;
  const stimulus = trial ? stimulusFor(trial, config) : null;
  const total = sessionTrials(config);
  const shown = Math.min(total, Math.max(1, view.trial !== null ? view.trial + 1 : evaluated + 1));
  const warmup = stage === "running" && view.trial !== null && view.trial < config.n;
  const mode = MODE_LABEL[streamMode(config)];
  const streamNames = activeStreams(config).map((s) => s[0].toUpperCase() + s.slice(1)).join(" + ");

  return (
    <div className="container play-screen nb-screen flex flex-col py-3 sm:py-4">
      <div className="play-landscape mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-3">
        <div data-timer-clear="soft" className="flex shrink-0 items-center justify-between gap-2">
          <Button variant="ghost" size="sm" className="-ml-2" onClick={openQuit}>
            <X /> Quit
          </Button>
          <div className="min-w-0 text-center leading-tight">
            <p className="truncate text-sm font-semibold">
              {mode} · n = {config.n}
            </p>
            <p className="truncate text-xs text-muted-foreground">{streamNames}</p>
          </div>
          <Button variant="outline" size="sm" onClick={paused ? resume : pause} disabled={stage === "finished" || dialogOpen} aria-keyshortcuts="Escape P">
            {paused ? <Play /> : <Pause />} {paused ? "Resume" : "Pause"}
          </Button>
        </div>

        <div className="play-panel flex min-h-0 flex-1 flex-col gap-3">
          <div className="play-stage min-h-0 flex-1">
            <div className="play-square relative">
              <Board grid={config.grid} stimulus={stimulus} empty={!lit} />

              {stage === "countdown" && !paused && (
                <div className="nb-overlay" aria-live="polite">
                  <CountdownDisplay step={{ kind: "count", value: count }} size="sm" />
                </div>
              )}

              {paused && !dialogOpen && (
                <div className="nb-overlay" role="dialog" aria-label="Paused">
                  <p className="text-lg font-semibold">Paused</p>
                  <p className="max-w-[16rem] text-center text-xs text-muted-foreground">Paused. Nothing changes until you return.</p>
                  <Button size="lg" onClick={resume} autoFocus>
                    <Play /> Resume
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3">
            <p className="flex min-w-0 items-center gap-2 text-sm">
              <span className="font-mono font-semibold tabular-nums">
                Flash {shown}
                {config.unlimited ? "" : `/${total}`}
              </span>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">{clock(elapsedMs)}</span>
              {warmup && <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Not scored</span>}
            </p>
            <Lives lives={lives} flash={flash} />
          </div>

          {config.unlimited && (
            <div className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              <span>{canFinish ? "Unlimited: play on, or finish and save." : `Unlimited: finish after ${MIN_SCOREABLE} scored flashes (${scored}/${MIN_SCOREABLE}).`}</span>
              <Button size="sm" variant="outline" onClick={openFinish} disabled={!canFinish || dialogOpen}>
                <Flag /> Finish
              </Button>
            </div>
          )}

          <ResponseBar streams={config.streams} pressedMask={pressedMask} feedback={feedback} disabled={paused} onRespond={(stream, at) => respond(stream, at)} />

          <p className={cn("shrink-0 text-center text-xs text-muted-foreground", "hidden sm:block pointer-coarse:hidden")}>
            {activeStreams(config).map((s) => `${STREAM_KEY[s]} = ${s}`).join(" · ")} · Esc pauses
          </p>
          <p className="shrink-0 text-center text-xs text-muted-foreground sm:hidden pointer-coarse:block">Tap when it matches the one from {config.n} back.</p>
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {lives < LIVES ? `${lives} ${lives === 1 ? "life" : "lives"} left.` : ""}
        {feedback ? ` ${activeStreams(config).map((s) => `${s} ${feedback.results[s]?.correct ? "correct" : "wrong"}`).join(", ")}.` : ""}
      </p>

      {confirmFinish && (
        <ConfirmDialog
          title="Finish this session?"
          message={`Your ${evaluated} played ${evaluated === 1 ? "flash" : "flashes"} are scored and saved. The flash in progress is not counted.`}
          confirmLabel="Finish and save"
          cancelLabel="Keep playing"
          onConfirm={() => {
            setConfirmFinish(false);
            if (!finishNow()) resume();
          }}
          onCancel={closeFinish}
        />
      )}

      {confirmQuit && (
        <ConfirmDialog
          title="Quit this session?"
          message="The session is not saved and earns no coins."
          confirmLabel="Quit session"
          destructive
          onConfirm={() => {
            setConfirmQuit(false);
            onQuit();
          }}
          onCancel={closeQuit}
        />
      )}
    </div>
  );
}
