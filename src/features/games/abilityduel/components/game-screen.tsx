"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { GameFrame, GameHeader, TextQuestion } from "@/components/game/game-frame";
import { useTouchKeypad } from "@/components/common/answer-keypad";
import { DuelKeypad } from "@/features/games/abilityduel/components/keypad";
import { ABILITY_LABEL, type DuelConfig } from "@/features/games/abilityduel/lib/config";
import { createMatch, questionLeftMs, submit, tick, timeLeftMs, type DuelState, type MatchResult, type RoundRecord } from "@/features/games/abilityduel/lib/engine";
import type { SoundPlayer } from "@/lib/sound";
import { usePhoneBack } from "@/components/common/use-phone-back";

const clock = (ms: number) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const MAX_LENGTH = 24;

function Score({ label, value, you }: { label: string; value: number; you?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-label text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={cn("min-w-14 rounded-lg border bg-card px-3 py-1 text-center font-sans text-2xl font-bold tabular-nums", you ? "border-brand/60 text-brand" : "border-border")}>{value}</span>
    </div>
  );
}

export function GameScreen({
  config,
  sound,
  soundOn,
  onSoundChange,
  onFinished,
  onQuit,
}: {
  config: DuelConfig;
  sound: SoundPlayer;
  soundOn: boolean;
  onSoundChange: (on: boolean) => void;
  onFinished: (result: MatchResult, records: RoundRecord[]) => void;
  onQuit: () => void;
}) {
  const [state, setState] = useState<DuelState>(() => createMatch(config, Date.now(), Math.random));
  const [now, setNow] = useState(() => Date.now());
  const [input, setInput] = useState("");
  const touch = useTouchKeypad();
  const reported = useRef(false);

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setState((s) => tick(config, s, t, Math.random));
    }, 100);
    return () => clearInterval(id);
  }, [config]);

  // Sounds follow the events the engine raises.
  const eventId = state.event?.id ?? 0;
  const eventKind = state.event?.kind;
  useEffect(() => {
    if (!eventKind) return;
    sound.play(eventKind === "correct" ? "correct" : eventKind === "go" ? "go" : eventKind === "bot-miss" ? "tick" : "wrong");
  }, [eventId, eventKind, sound]);

  useEffect(() => {
    if (state.phase === "over" && state.result && !reported.current) {
      reported.current = true;
      onFinished(state.result, state.records);
    }
  }, [state.phase, state.result, state.records, onFinished]);

  // A fresh question starts with an empty answer.
  useEffect(() => {
    const timer = setTimeout(() => setInput(""), 0);
    return () => clearTimeout(timer);
  }, [state.round]);

  const open = state.phase === "question";
  const locked = open && now < state.lockedUntil;
  const factors = state.question.ability === "factor";

  const send = () => {
    if (!open || locked || input === "") return;
    const t = Date.now();
    setState((s) => submit(config, s, input, t));
    setInput("");
  };

  const press = (key: string) => {
    if (!open) return;
    setInput((v) => (v.length >= MAX_LENGTH ? v : key === "×" ? (v === "" || v.endsWith("×") ? v : `${v}×`) : v + key));
  };
  const back = () => setInput((v) => v.slice(0, -1));

  // The phone's back quits, like the X and Escape.
  usePhoneBack(onQuit);

  // The physical keyboard: digits, a separator for factor questions, Backspace and Enter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (factors && ["x", "X", "*", " ", ",", "×"].includes(e.key)) press("×");
      else if (e.key === "Backspace") back();
      else if (e.key === "Enter") send();
      else if (e.key === "Escape") onQuit();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const left = timeLeftMs(config, state, now);
  const qLeft = questionLeftMs(config, state, now);
  const timer = state.phase === "countdown" ? null : left !== null ? clock(left) : clock(qLeft);
  const last = state.records[state.records.length - 1];

  let status: string;
  if (state.phase === "countdown") status = "Get ready";
  else if (state.phase === "reveal" && last) status = last.winner === "player" ? `You got it in ${secs(last.ms)}` : last.winner === "bot" ? "The opponent got it first" : "Time's up";
  else if (locked) status = `Locked out for ${Math.ceil((state.lockedUntil - now) / 1000)} s`;
  else if (state.botOut) status = "The opponent missed. It's yours.";
  else status = state.overtime ? "Sudden death" : "Opponent is thinking…";

  const countdownLeft = Math.max(1, Math.ceil((config.countdown * 1000 - (now - state.phaseAt)) / 1000));
  const botProgress = open && !state.botOut ? Math.min(1, (now - state.phaseAt) / Math.max(1, state.bot.atMs)) : state.botOut ? 1 : 0;
  const sub = config.format === "race" ? `Round ${state.round} · first to ${config.target}` : config.format === "rounds" ? `Round ${Math.min(state.round, config.rounds)} of ${config.rounds}` : `Round ${state.round}`;

  return (
    <GameFrame
      label="Ability Duel"
      header={<GameHeader onQuit={onQuit} timer={timer} timerLow={(left ?? qLeft) <= 10_000 && state.phase !== "countdown"} sub={sub} soundOn={soundOn} onSoundChange={onSoundChange} />}
      question={
        <div className="flex w-full max-w-md flex-col items-center gap-5">
          <div className="flex w-full items-end justify-between px-2">
            <Score label="You" value={state.player} you />
            <span className="mb-1 text-center font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">{status}</span>
            <Score label="Opponent" value={state.botScore} />
          </div>
          {state.phase === "countdown" ? (
            <p data-timer-clear className="font-sans text-8xl font-bold tabular-nums">{countdownLeft}</p>
          ) : (
            <>
              <span className="rounded-lg bg-secondary px-3 py-1 font-label text-xs font-bold uppercase tracking-widest">{ABILITY_LABEL[state.question.ability]}</span>
              <TextQuestion text={state.question.prompt} />
              {state.phase === "reveal" ? (
                <p className="font-sans text-lg tabular-nums text-muted-foreground">
                  Answer: <span className="font-semibold text-foreground">{state.question.answerText}</span>
                </p>
              ) : (
                <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-destructive/70 transition-[width] duration-100" style={{ width: `${botProgress * 100}%` }} />
                </div>
              )}
            </>
          )}
        </div>
      }
      answer={
        <div className="flex w-full max-w-xs flex-col items-center gap-1">
          <p className="font-label text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{factors ? "Type the primes, separated by ×" : "Type your answer"}</p>
          <div role="textbox" aria-readonly aria-label="Your answer" className={cn("flex h-14 w-full items-center justify-center rounded-xl border bg-card px-3 font-sans text-3xl font-bold tabular-nums", locked ? "border-destructive/50 opacity-60" : "border-border")}>
            {input}
            <span aria-hidden className="ml-0.5 h-7 w-0.5 animate-pulse bg-foreground/60" />
          </div>
        </div>
      }
      keypad={touch ? <DuelKeypad factors={factors} disabled={!open || locked} onKey={press} onBackspace={back} onSubmit={send} /> : undefined}
    />
  );
}
