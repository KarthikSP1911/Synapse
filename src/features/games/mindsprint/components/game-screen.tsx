"use client";

import { CountdownDisplay } from "@/components/common/countdown-display";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnswerKeypad, useTouchKeypad } from "@/components/common/answer-keypad";
import { AnswerInput } from "@/components/game/answer-input";
import { GameFrame, GameHeader } from "@/components/game/game-frame";
import { Button } from "@/components/ui/button";
import { RoundResult } from "@/features/games/mindsprint/components/round-result";
import { displayNumber, displayOperand, parseAnswerText, sanitizeAnswer } from "@/features/games/mindsprint/lib/arithmetic";
import { MAX_RESPONSE_MS } from "@/lib/records";
import { scoreRound, type RoundOutcome } from "@/features/games/mindsprint/lib/scoring";
import type { SoundPlayer } from "@/lib/sound";
import { COUNTDOWN_FROM, buildTimeline, runTimeline } from "@/lib/timeline";
import { loadCountdownPreference } from "@/lib/app-preferences";
import { OPERATION_SYMBOL, type Flash, type GeneratedRound, type PlayedRound, type RoundConfig } from "@/features/games/mindsprint/lib/types";
import type { AnswerFormat } from "@/features/skills/lib/types";
import { usePhoneBack } from "@/components/common/use-phone-back";

type Phase =
  | { kind: "countdown"; value: number }
  | { kind: "go" }
  | { kind: "flash"; index: number; visible: boolean }
  | { kind: "answer" }
  | { kind: "result"; round: PlayedRound; outcome: RoundOutcome }
  /** The round was stopped before the answer box: the tab was hidden, or the player asked to quit. */
  | { kind: "interrupted"; reason: "hidden" | "quit" };

const SEQUENCE_PHASES: Phase["kind"][] = ["countdown", "go", "flash"];
const keypadFormat = (config: RoundConfig): AnswerFormat => (config.decimals ? { kind: "number" } : config.allowNegative ? { kind: "integer", signed: true } : { kind: "integer" });

function FlashDisplay({ flash, index, visible }: { flash: Flash; index: number; visible: boolean }) {
  const text = flash.op === null ? displayNumber(flash.value) : displayOperand(flash.value);
  // Capped by the height the game frame leaves for the question (`cqh`), so a short screen with the number pad shrinks the number instead of overlapping it.
  const size =
    text.length <= 4
      ? "text-[length:min(6rem,70cqh)] sm:text-[length:min(8rem,70cqh)]"
      : text.length <= 7
        ? "text-[length:min(4.5rem,70cqh)] sm:text-[length:min(6rem,70cqh)]"
        : "text-[length:min(3rem,70cqh)] sm:text-[length:min(4.5rem,70cqh)]";
  return (
    <div data-timer-clear className="flex h-44 max-h-[100cqh] items-center justify-center leading-none sm:h-56" aria-hidden>
      {visible && (
        <div key={index} className="animate-in fade-in zoom-in-95 flex items-center gap-4 font-sans font-bold tabular-nums duration-100 sm:gap-6">
          {flash.op !== null && <span className="text-[length:min(3.75rem,50cqh)] text-muted-foreground sm:text-[length:min(6rem,50cqh)]">{OPERATION_SYMBOL[flash.op]}</span>}
          <span className={size}>{text}</span>
        </div>
      )}
    </div>
  );
}

export interface GameScreenProps {
  rounds: GeneratedRound[];
  sound: SoundPlayer;
  soundOn: boolean;
  onSoundChange: (next: boolean) => void;
  /** Called as soon as the last answer is in, so the session is saved even if the player leaves from the result screen. */
  onFinished: (played: PlayedRound[]) => void;
  onSummary: () => void;
  onQuit: () => void;
}

export function GameScreen({ rounds, sound, soundOn, onSoundChange, onFinished, onSummary, onQuit }: GameScreenProps) {
  const touchKeypad = useTouchKeypad();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(() => (loadCountdownPreference() ? { kind: "countdown", value: COUNTDOWN_FROM } : { kind: "go" }));
  const [answer, setAnswer] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);

  const phaseRef = useRef(phase);
  const playedRef = useRef<PlayedRound[]>([]);
  const cancelRef = useRef<(() => void) | null>(null);
  const answerShownAt = useRef(0);
  /** Set from the moment an answer is accepted until the next round starts, so a double press cannot submit twice. */
  const lockedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const round = rounds[index];
  const config = round.config;

  const startRound = useCallback(
    (i: number) => {
      cancelRef.current?.();
      lockedRef.current = false;
      setIndex(i);
      setAnswer("");
      setProblem(null);
      // With the countdown switched off in Settings the round opens on the short start signal instead of 3-2-1.
      const countdownFrom = loadCountdownPreference() ? COUNTDOWN_FROM : 0;
      setPhase(countdownFrom > 0 ? { kind: "countdown", value: countdownFrom } : { kind: "go" });
      // Countdown ticks, the start signal, every flash and the answer box all come from one schedule, so sounds and numbers stay in step.
      cancelRef.current = runTimeline(buildTimeline(rounds[i].config, countdownFrom), (event) => {
        switch (event.kind) {
          case "count":
            setPhase({ kind: "countdown", value: event.value });
            sound.play("tick");
            break;
          case "go":
            setPhase({ kind: "go" });
            sound.play("go");
            break;
          case "show":
            setPhase({ kind: "flash", index: event.index, visible: true });
            break;
          case "hide":
            setPhase((current) => (current.kind === "flash" && current.index === event.index ? { ...current, visible: false } : current));
            break;
          case "answer":
            answerShownAt.current = performance.now();
            setPhase({ kind: "answer" });
            break;
        }
      });
    },
    [rounds, sound]
  );

  // Begin the first round once mounted; stop every pending timer on the way out.
  useEffect(() => {
    const timer = setTimeout(() => startRound(0), 0);
    return () => {
      clearTimeout(timer);
      cancelRef.current?.();
    };
  }, [startRound]);

  // A hidden tab cannot be trusted to keep the timing, and the player would miss numbers: stop the round and offer a restart.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && SEQUENCE_PHASES.includes(phaseRef.current.kind)) {
        cancelRef.current?.();
        setPhase({ kind: "interrupted", reason: "hidden" });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Closing or reloading the tab mid-session would lose it.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const openQuit = useCallback(() => {
    if (SEQUENCE_PHASES.includes(phaseRef.current.kind)) {
      cancelRef.current?.();
      setPhase({ kind: "interrupted", reason: "quit" });
    }
    setConfirmQuit(true);
  }, []);

  const closeQuit = useCallback(() => {
    setConfirmQuit(false);
    if (phaseRef.current.kind === "interrupted") startRound(index);
  }, [index, startRound]);

  // The phone's back does what Escape does: ask to quit, or close the question.
  usePhoneBack(confirmQuit ? closeQuit : openQuit);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirmQuit) closeQuit();
      else openQuit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmQuit, openQuit, closeQuit]);

  const submit = (skip = false) => {
    if (phaseRef.current.kind !== "answer" || lockedRef.current) return;
    let text: string | null = null;
    if (!skip) {
      // A trailing decimal point ("7.") is harmless, so it is dropped instead of being reported as a mistake.
      const typed = answer.trim().replace(/\.$/, "");
      const parsed = parseAnswerText(typed);
      if (!parsed.ok) {
        setProblem(parsed.reason);
        inputRef.current?.focus();
        return;
      }
      text = typed;
    }
    lockedRef.current = true;
    const responseMs = Math.min(MAX_RESPONSE_MS, Math.max(0, Math.round(performance.now() - answerShownAt.current)));
    const playedRound: PlayedRound = { config, flashes: round.flashes, answer: text, responseMs };
    const outcome = scoreRound(playedRound);
    sound.play(outcome.correct ? "correct" : "wrong");

    const all = [...playedRef.current, playedRound];
    playedRef.current = all;
    setPhase({ kind: "result", round: playedRound, outcome });
    if (all.length === rounds.length) onFinished(all);
  };

  const next = () => (index + 1 < rounds.length ? startRound(index + 1) : onSummary());

  const toggleSign = () => {
    if (!config.allowNegative) return;
    setAnswer((current) => (current.startsWith("-") ? current.slice(1) : `-${current}`));
    setProblem(null);
  };

  const isLast = index + 1 === rounds.length;
  const needsSignButton = config.allowNegative && config.decimals;

  const announcement =
    phase.kind === "countdown"
      ? String(phase.value)
      : phase.kind === "go"
        ? "Go"
        : phase.kind === "flash"
          ? `Number ${phase.index + 1} of ${config.flashes}`
          : phase.kind === "answer"
            ? "Enter your answer"
            : phase.kind === "result"
              ? phase.outcome.correct
                ? "Correct"
                : "Incorrect"
              : "Round stopped";

  const submitButton = (
    <Button size="xl" className="w-full" onClick={() => submit()} disabled={answer.trim() === ""}>
      Submit <ArrowRight />
    </Button>
  );

  const inAnswer = phase.kind === "answer";
  // Hidden (not removed) outside the answer phase so the question area keeps the same size from the first flash to the answer.
  const hideUnlessAnswer = inAnswer ? "" : "invisible";

  return (
    <>
      <p className="sr-only" aria-live="assertive">
        {announcement}
      </p>

      <GameFrame
        label="MindSprint round"
        header={<GameHeader onQuit={openQuit} sub={`Round ${index + 1} / ${rounds.length}`} soundOn={soundOn} onSoundChange={onSoundChange} />}
        question={
          <>
            {phase.kind === "countdown" && <CountdownDisplay step={{ kind: "count", value: phase.value }} />}
            {phase.kind === "go" && <CountdownDisplay step={{ kind: "go" }} />}
            {phase.kind === "flash" && <FlashDisplay flash={round.flashes[phase.index]} index={phase.index} visible={phase.visible} />}
            {(phase.kind === "answer" || phase.kind === "result" || phase.kind === "interrupted") && <div className="h-44 sm:h-56" aria-hidden />}
          </>
        }
        answer={
          <div className={cn("flex w-full flex-col items-center gap-2", hideUnlessAnswer)} aria-hidden={!inAnswer || undefined} data-timer-clear>
            <AnswerInput
              ref={inputRef}
              inputMode={touchKeypad ? "none" : config.decimals || config.allowNegative ? "text" : "numeric"}
              // Read-only is what guarantees no OS keyboard on touch devices; the number pad below types instead.
              readOnly={touchKeypad}
              disabled={!inAnswer}
              tabIndex={inAnswer ? 0 : -1}
              aria-label="Your answer"
              aria-describedby={problem ? "ms-answer-problem" : undefined}
              invalid={problem !== null}
              value={answer}
              onChange={(e) => {
                setAnswer(sanitizeAnswer(e.target.value, config));
                setProblem(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="?"
            />
            <p id="ms-answer-problem" role="alert" className="min-h-5 text-center text-sm text-destructive">
              {problem}
            </p>
            {needsSignButton && (
              <Button variant="outline" size="sm" onClick={toggleSign} disabled={!inAnswer} aria-label="Toggle minus sign">
                <span aria-hidden className="font-mono text-base leading-none">±</span> Sign
              </Button>
            )}
            {!touchKeypad && <div className="w-full max-w-sm">{submitButton}</div>}
          </div>
        }
        keypad={
          touchKeypad && (
            <div className={hideUnlessAnswer} aria-hidden={!inAnswer || undefined}>
              <AnswerKeypad
                format={keypadFormat(config)}
                disabled={!inAnswer}
                onKey={(key) => {
                  if (key === "-") toggleSign();
                  else {
                    setAnswer((current) => sanitizeAnswer(current + key, config));
                    setProblem(null);
                  }
                }}
                onBackspace={() => {
                  setAnswer((current) => current.slice(0, -1));
                  setProblem(null);
                }}
                action={submitButton}
              />
            </div>
          )
        }
      />

      {phase.kind === "result" && (
        <div className="fixed inset-0 z-[75] flex flex-col bg-background">
          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            <div data-timer-clear="soft" className="mx-auto w-full max-w-xl space-y-5 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="space-y-1 text-center">
                <p className={cn("animate-pop text-4xl font-semibold tracking-tight sm:text-5xl", phase.outcome.correct ? "text-success" : phase.outcome.answered ? "text-destructive" : "text-muted-foreground")}>
                  {phase.outcome.correct ? "Correct!" : phase.outcome.answered ? "Not quite" : "Skipped"}
                </p>
                <p className="font-mono text-sm tabular-nums text-muted-foreground">{phase.outcome.correct ? `+${phase.outcome.points} points` : "0 points"}</p>
              </div>
              <RoundResult round={phase.round} outcome={phase.outcome} />
            </div>
          </div>
          <div data-timer-clear="soft" className="border-t border-border bg-background px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto max-w-xl">
              <Button size="xl" className="w-full" onClick={next} autoFocus>
                {isLast ? "See results" : "Next round"} <ArrowRight />
              </Button>
            </div>
          </div>
        </div>
      )}

      {phase.kind === "interrupted" && !confirmQuit && (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-background px-5">
          <div className="max-w-sm space-y-4 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-secondary text-muted-foreground">
              <Eye className="size-5" aria-hidden />
            </span>
            <p className="text-2xl font-semibold tracking-tight">Round stopped</p>
            <p className="text-sm text-muted-foreground">You switched away, so the round will restart.</p>
            <Button size="lg" onClick={() => startRound(index)} autoFocus>
              Restart round
            </Button>
          </div>
        </div>
      )}

      {confirmQuit && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="ms-quit-title" className="fixed inset-0 z-[80] grid place-items-center bg-background/95 px-5 backdrop-blur-sm">
          <div className="max-w-sm space-y-4 text-center">
            <p id="ms-quit-title" className="text-2xl font-semibold tracking-tight">
              Quit this session?
            </p>
            <p className="text-sm text-muted-foreground">Only finished sessions are saved, so this one will be lost.</p>
            <div className="flex justify-center gap-2">
              <Button size="lg" onClick={closeQuit} autoFocus>
                Keep playing
              </Button>
              <Button size="lg" variant="outline" onClick={onQuit}>
                Quit
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
