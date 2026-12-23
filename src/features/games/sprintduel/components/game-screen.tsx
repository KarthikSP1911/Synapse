"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GameFrame, GameHeader, StackedQuestion } from "@/components/game/game-frame";
import { AnswerKeypad, useTouchKeypad } from "@/components/common/answer-keypad";
import { COUNTDOWN_MS, answer, createSprint, score, skip, tick, timeLeftMs, type AnswerRecord, type MatchSeconds, type SprintState } from "@/features/games/sprintduel/lib/engine";
import { KIND_LABEL, type Question } from "@/features/games/sprintduel/lib/questions";
import type { SoundPlayer } from "@/lib/sound";
import { usePhoneBack } from "@/components/common/use-phone-back";

const clock = (ms: number) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
const MAX_LENGTH = 7;
const INTEGER = { kind: "integer" } as const;

export interface FinishedSprint {
  records: AnswerRecord[];
  /** The question on screen when time ran out, so the expected score also counts the work that was cut short. */
  unfinished: Question;
}

export function GameScreen({
  seconds,
  rating,
  sound,
  soundOn,
  onSoundChange,
  onFinished,
  onQuit,
}: {
  seconds: MatchSeconds;
  rating: number;
  sound: SoundPlayer;
  soundOn: boolean;
  onSoundChange: (on: boolean) => void;
  onFinished: (result: FinishedSprint) => void;
  onQuit: () => void;
}) {
  const [state, setState] = useState<SprintState>(() => createSprint(seconds, rating, Date.now(), Math.random));
  const [now, setNow] = useState(() => Date.now());
  const [input, setInput] = useState("");
  /** Bumped on every wrong answer, to restart the shake. */
  const [shake, setShake] = useState(0);
  const touch = useTouchKeypad();
  const reported = useRef(false);
  // The latest state and answer, kept beside React's copies: keys can arrive faster than the screen redraws, and each must
  // build on the one before it rather than on the last render.
  const stateRef = useRef(state);
  const inputRef = useRef("");

  const commit = (next: SprintState) => {
    stateRef.current = next;
    setState(next);
  };
  const setAnswer = (text: string) => {
    inputRef.current = text;
    setInput(text);
  };

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const next = tick(stateRef.current, t);
      if (next !== stateRef.current) {
        stateRef.current = next;
        setState(next);
      }
    }, 100);
    return () => clearInterval(id);
  }, []);

  const eventId = state.event?.id ?? 0;
  const eventKind = state.event?.kind;
  useEffect(() => {
    if (!eventKind) return;
    sound.play(eventKind === "correct" ? "correct" : eventKind === "go" ? "go" : eventKind === "over" ? "alert" : eventKind === "skip" ? "tick" : "wrong");
  }, [eventId, eventKind, sound]);

  useEffect(() => {
    if (state.phase === "over" && !reported.current) {
      reported.current = true;
      onFinished({ records: state.records, unfinished: state.question });
    }
  }, [state.phase, state.records, state.question, onFinished]);

  const playing = state.phase === "playing";

  /** Checks the answer as typed; Enter also judges an answer that is still short. */
  const type = (text: string, submitted = false) => {
    if (stateRef.current.phase !== "playing") return;
    const result = answer(stateRef.current, text, Date.now(), Math.random, submitted);
    commit(result.state);
    setAnswer(result.result === "typing" ? text : "");
    if (result.result === "wrong") setShake((n) => n + 1);
  };

  const press = (key: string) => {
    if (/^\d$/.test(key) && inputRef.current.length < MAX_LENGTH) type(inputRef.current + key);
  };
  const back = () => setAnswer(inputRef.current.slice(0, -1));
  const pass = () => {
    if (stateRef.current.phase !== "playing") return;
    commit(skip(stateRef.current, Date.now(), Math.random));
    setAnswer("");
  };

  // The phone's back quits, like the X and Escape.
  usePhoneBack(onQuit);

  // The physical keyboard: digits, Backspace, Enter to judge a short answer, Escape to quit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
      else if (e.key === "Enter") {
        if (inputRef.current !== "") type(inputRef.current, true);
      } else if (e.key === "Escape") onQuit();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const left = timeLeftMs(state, now);
  const countdownLeft = Math.max(1, Math.ceil((COUNTDOWN_MS - (now - state.startedAt)) / 1000));
  const q = state.question;
  const rows = q.operands.map((n, i) => ({ op: i === 0 ? null : q.ops[i - 1], value: String(n) }));
  const points = score(state.records);

  return (
    <GameFrame
      label="Sprint Duel"
      header={
        <GameHeader
          onQuit={onQuit}
          timer={state.phase === "countdown" ? null : clock(left)}
          timerLow={playing && left <= 10_000}
          sub={`Level ${state.level.index} · rating ${state.rating}`}
          soundOn={soundOn}
          onSoundChange={onSoundChange}
        />
      }
      question={
        state.phase === "countdown" ? (
          <p data-timer-clear className="font-sans text-8xl font-bold tabular-nums" aria-live="polite">
            {countdownLeft}
          </p>
        ) : (
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-secondary px-3 py-1 font-label text-xs font-bold uppercase tracking-widest">{KIND_LABEL[q.kind]}</span>
              <span className="rounded-lg border border-brand/50 px-3 py-1 font-label text-xs font-bold uppercase tracking-widest text-brand tabular-nums" aria-live="polite">
                {points} correct
              </span>
            </div>
            <StackedQuestion rows={rows} />
          </div>
        )
      }
      answer={
        <div className="flex w-full max-w-xs flex-col items-center gap-2">
          <div
            key={shake}
            role="textbox"
            aria-readonly
            aria-label="Your answer"
            className={cn("flex h-14 w-full items-center justify-center rounded-xl border bg-card px-3 font-sans text-3xl font-bold tabular-nums", shake > 0 && state.wrongNow > 0 ? "animate-shake border-destructive/60" : "border-border")}
          >
            {input}
            <span aria-hidden className="ml-0.5 h-7 w-0.5 animate-pulse bg-foreground/60" />
          </div>
          {!touch && (
            <Button variant="ghost" size="sm" disabled={!playing} onClick={pass}>
              Skip
            </Button>
          )}
        </div>
      }
      keypad={
        touch ? (
          <AnswerKeypad
            format={INTEGER}
            disabled={!playing}
            onKey={press}
            onBackspace={back}
            action={
              <Button variant="outline" className="h-11 w-full" disabled={!playing} onPointerDown={(e) => e.preventDefault()} onClick={pass}>
                Skip
              </Button>
            }
          />
        ) : undefined
      }
    />
  );
}
