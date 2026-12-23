"use client";

import { Spinner } from "@/components/ui/spinner";
import { log } from "@/lib/logger";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnswerKeypad, useTouchKeypad } from "@/components/common/answer-keypad";
import { AnswerInput } from "@/components/game/answer-input";
import { GameFrame, GameHeader, StackedQuestion, TextQuestion } from "@/components/game/game-frame";
import { Button } from "@/components/ui/button";
import { usePracticeSound } from "@/features/skills/components/use-practice-sound";
import { useStudyActivity } from "@/features/timer/components/use-study-activity";
import type { LocalStore } from "@/features/offline/lib/guest/api";
import { localFetchFor, summaryHref as summaryUrl } from "@/features/offline/lib/local-store";
import { inputProblem } from "@/features/skills/lib/answers";
import { questionFromId } from "@/features/skills/lib/build";
import { parseStacked } from "@/features/skills/lib/stack";
import { loadAutoSubmitPreference } from "@/lib/app-preferences";
import { skillHref } from "@/features/skills/lib/routes";
import type { AnswerFormat, Outcome, PublicQuestion } from "@/features/skills/lib/types";
import { usePlaytime } from "@/features/screentime/components/use-playtime";
import { useBackTo } from "@/components/common/back-link";
import { usePhoneBack } from "@/components/common/use-phone-back";

interface PracticeSessionProps {
  sessionId: string;
  /** Sessions live in this browser's localStorage, so requests are answered locally instead of by the server. */
  store: LocalStore;
}

interface Feedback {
  outcome: Outcome;
  isCorrect: boolean;
  picked: string | null;
}

const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// A short beat is enough to see the colour; mistakes are reviewed on the summary screen, not here.
const CORRECT_DELAY_MS = 350;
const INCORRECT_DELAY_MS = 600;

/** Characters that can ever be part of an answer in this format; anything else is dropped as it is typed. */
function sanitize(format: AnswerFormat, value: string): string {
  switch (format.kind) {
    case "integer": {
      const digits = value.replace(/[^\d]/g, "");
      // A minus is only kept at the very start (the typographic minus counts too).
      return format.signed && /^[-−]/.test(value) ? `-${digits}` : digits;
    }
    case "number": {
      if (format.signed || format.fractions) {
        const body = value.replace(format.fractions ? /[^\d./ ]/g : /[^\d.]/g, "");
        return format.signed && /^[-−]/.test(value) ? `-${body}` : body;
      }
      return value.replace(format.unit === "percent" ? /[^\d.%]/g : /[^\d.]/g, "");
    }
    case "fraction":
      return value.replace(/[^\d/ ]/g, "");
    case "choice":
      return "";
  }
}

// The numeric keyboards have no minus key on every platform, so signed answers use the plain text keyboard.
const inputModeFor = (format: AnswerFormat) =>
  format.kind === "integer"
    ? format.signed
      ? "text"
      : "numeric"
    : format.kind === "number"
      ? format.signed || format.fractions
        ? "text"
        : "decimal"
      : "text";

export default function PracticeSession({ sessionId, store }: PracticeSessionProps) {
  const router = useRouter();
  const backTo = useBackTo();
  const request = localFetchFor(store);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [question, setQuestion] = useState<PublicQuestion | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answered, setAnswered] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [targetCount, setTargetCount] = useState<number | null>(null);
  const [isTimed, setIsTimed] = useState(false);
  const [questionLimit, setQuestionLimit] = useState<number>(0);
  const [questionLeft, setQuestionLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  /** Set once the session has been ended (by the user, by its own clock or by its last question). */
  const [ended, setEnded] = useState(false);
  const summaryHref = summaryUrl(sessionId);
  const touchKeypad = useTouchKeypad();
  const { player: sound, soundOn, changeSound } = usePracticeSound();

  const startTimeRef = useRef(0);
  const pausedAtRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Set once the current question has been reported as timed out, so a failed report is not re-sent every tick. */
  const timeoutSentRef = useRef(false);

  const later = useCallback((fn: () => void, ms: number) => {
    timeoutsRef.current.push(setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const timeouts = timeoutsRef.current;
    return () => timeouts.forEach(clearTimeout);
  }, []);

  // Preferences live in localStorage, so they are read after mount.
  useEffect(() => {
    const timer = setTimeout(() => setAutoSubmit(loadAutoSubmitPreference()), 0);
    return () => clearTimeout(timer);
  }, []);

  const finishingRef = useRef(false);

  const finishSession = useCallback(async () => {
    // The countdown calls this on every tick once it reaches zero; only the first call may run.
    if (finishingRef.current) return;
    finishingRef.current = true;
    setEnded(true);
    try {
      await request(`/api/sessions/${sessionId}/end`, { method: "POST" });
    } catch (err) {
      log.error("Could not end the session on the server (the summary opens anyway)", err, { sessionId });
    }
    // The summary takes the finished session's place, so back from it goes to where the session was started.
    router.replace(summaryUrl(sessionId));
  }, [sessionId, router, request]);

  usePlaytime({ activity: question ? `practice:${question.skill}` : null, active: !!question && !ended, paused, clocked: isTimed });

  // The study timer waits for the session to end. Endless sessions have no natural end, so they get its 3-minute grace; a paused one is a safe point.
  useStudyActivity({
    active: !!question && !ended,
    endless: !!question && !isTimed && targetCount === null,
    paused,
    soundOn: () => soundOn,
    flush: async () => {
      // Quit from the timer: end what has been answered so it is saved, as "End session" does. An untouched session is left as it is.
      if (answered === 0 || finishingRef.current) return;
      finishingRef.current = true;
      setEnded(true);
      try {
        await request(`/api/sessions/${sessionId}/end`, { method: "POST" });
      } catch (err) {
        log.error("Could not end the session on the server (the timer quit goes on)", err, { sessionId });
      }
    },
  });

  /** Expresses the server's deadline on this device's clock so a skewed clock cannot shift the countdown. */
  const syncDeadline = useCallback((startedAt: string, duration: number, pausedMs: number, serverNow: number) => {
    const serverDeadline = new Date(startedAt).getTime() + duration * 1000 + pausedMs;
    setDeadline(Date.now() + (serverDeadline - serverNow));
  }, []);

  const loadQuestion = useCallback(
    async (previousId?: string) => {
      try {
        const query = previousId ? `?exclude=${encodeURIComponent(previousId)}` : "";
        const res = await request(`/api/sessions/${sessionId}/next${query}`);
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = await res.json();
        if (data.finished) {
          setEnded(true);
          router.replace(summaryUrl(sessionId));
          return;
        }
        setIsTimed(data.mode === "timed");
        if (data.durationSeconds) {
          syncDeadline(data.startedAt, data.durationSeconds, data.pausedMs ?? 0, data.serverNow);
        }
        if (typeof data.targetQuestionCount === "number") setTargetCount(data.targetQuestionCount);
        setQuestionLimit(data.questionTimeLimitSeconds ?? 0);
        if (data.paused) {
          pausedAtRef.current = Date.now();
          setPaused(true);
        }
        setError(null);
        setQuestion(data.question as PublicQuestion);
        setAnswer("");
        setFeedback(null);
        startTimeRef.current = Date.now();
        timeoutSentRef.current = false;
        later(() => inputRef.current?.focus(), 30);
      } catch (err) {
        log.error("Could not load the next question", err, { sessionId });
        setError("Could not load the next question. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [sessionId, router, request, later, syncDeadline]
  );

  useEffect(() => {
    if (deadline === null || paused) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) finishSession();
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [deadline, paused, finishSession]);

  useEffect(() => {
    // Deferred so the initial fetch is cancelled cleanly if the effect re-runs (e.g. StrictMode).
    const timer = setTimeout(() => loadQuestion(), 0);
    return () => clearTimeout(timer);
  }, [loadQuestion]);

  /** Sends one attempt and schedules what happens next. */
  const submitAttempt = useCallback(
    async (kind: "answered" | "skipped" | "timed_out", userAnswer?: string) => {
      if (!question || submitting || feedback || paused) return;
      // An answer is a tap or key press, which is also when a browser lets audio start if the Start tap did not already.
      sound.unlock();
      setSubmitting(true);
      setError(null);
      const responseTimeMs = Date.now() - startTimeRef.current;

      try {
        const res = await request(`/api/sessions/${sessionId}/attempt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: question.id, userAnswer, outcome: kind, hinted: false, responseTimeMs }),
        });
        if (res.status === 400) {
          const data = await res.json().catch(() => ({}));
          setError(typeof data.error === "string" ? data.error : "That answer could not be checked.");
          return;
        }
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data: { isCorrect: boolean; outcome: Outcome; finished: boolean } = await res.json();

        setAnswered((n) => n + 1);
        if (kind !== "skipped") sound.play(data.isCorrect ? "correct" : "wrong");
        setFeedback({ outcome: data.outcome, isCorrect: data.isCorrect, picked: kind === "answered" ? (userAnswer ?? null) : null });

        later(
          () => {
            if (data.finished) {
              setEnded(true);
              router.replace(summaryHref);
              return;
            }
            setQuestionNumber((n) => n + 1);
            loadQuestion(question.id);
          },
          data.isCorrect ? CORRECT_DELAY_MS : INCORRECT_DELAY_MS
        );
      } catch (err) {
        log.error("Could not submit an answer", err, { sessionId });
        setError("Could not submit your answer. Please try again.");
      } finally {
        setSubmitting(false);
      }
    },
    [question, submitting, feedback, paused, sessionId, request, router, summaryHref, loadQuestion, later, sound]
  );

  const togglePause = useCallback(async () => {
    if (!question || submitting) return;
    try {
      if (!paused) {
        const res = await request(`/api/sessions/${sessionId}/pause`, { method: "POST" });
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        pausedAtRef.current = Date.now();
        setPaused(true);
      } else {
        const res = await request(`/api/sessions/${sessionId}/resume`, { method: "POST" });
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = await res.json();
        // Time spent paused must not count towards this question's response time.
        startTimeRef.current += Date.now() - pausedAtRef.current;
        if (data.durationSeconds) syncDeadline(data.startedAt, data.durationSeconds, data.pausedMs, data.serverNow);
        setPaused(false);
        later(() => inputRef.current?.focus(), 30);
      }
    } catch (err) {
      log.error(paused ? "Could not resume the session" : "Could not pause the session", err, { sessionId });
      setError(paused ? "Could not resume. Please try again." : "Could not pause. Please try again.");
    }
  }, [question, submitting, paused, sessionId, request, syncDeadline, later]);

  // Per-question time limit.
  useEffect(() => {
    if (!question || !questionLimit || feedback || paused || submitting) {
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((startTimeRef.current + questionLimit * 1000 - Date.now()) / 1000));
      setQuestionLeft(left);
      if (left === 0 && !timeoutSentRef.current) {
        timeoutSentRef.current = true;
        submitAttempt("timed_out");
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [question, questionLimit, feedback, paused, submitting, submitAttempt]);

  const problem = question && answer.trim() !== "" ? inputProblem(question.answerFormat, answer, question.choices) : null;
  const canSubmit = !!question && answer.trim() !== "" && problem === null && !submitting && !feedback && !paused;
  const canAsk = !!question && !submitting && !feedback && !paused;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) submitAttempt("answered", answer.trim());
  };

  /** A whole-number answer is sent once it has as many characters as the right answer; other formats have no fixed length. */
  const expectedWhole = useMemo(() => {
    if (!question) return null;
    const kind = question.answerFormat.kind;
    if (kind !== "integer" && kind !== "number") return null;
    const expected = questionFromId(question.id)?.answerText;
    return expected && /^-?\d+$/.test(expected) ? expected : null;
  }, [question]);
  const autoSubmits = autoSubmit && expectedWhole !== null;

  const changeAnswer = (next: string) => {
    setAnswer(next);
    if (autoSubmits && canAsk && expectedWhole && /^-?\d+$/.test(next) && next.length === expectedWhole.length) submitAttempt("answered", next);
  };

  // Keyboard: Esc pauses/resumes, Alt+S skips, and 1-3 (or < = >) answer multiple-choice questions.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        togglePause();
        return;
      }
      if (paused || !canAsk || !question) return;
      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        submitAttempt("skipped");
      } else if (question.choices && !e.altKey) {
        const symbol: Record<string, string> = { ">": "gt", "<": "lt", "=": "eq" };
        const byNumber = question.choices[Number(e.key) - 1];
        const value = byNumber?.value ?? (question.choices.some((c) => c.value === symbol[e.key]) ? symbol[e.key] : undefined);
        if (value) {
          e.preventDefault();
          submitAttempt("answered", value);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused, canAsk, question, togglePause, submitAttempt]);

  /** The X: with answers given the session ends and its summary opens; with none it is left for the skill's page. */
  const quit = () => {
    if (answered > 0) void finishSession();
    else if (question) backTo(skillHref(question.skill));
  };
  // The phone's back closes the pause screen when it is up, and otherwise does the same as the X.
  usePhoneBack(question && !ended ? (paused ? togglePause : quit) : null);

  if (loading && !question) {
    return (
      <div className="grid min-h-dvh place-items-center" role="status">
        <div className="flex flex-col items-center gap-4">
          <Spinner />
          <p className="text-sm text-muted-foreground">Preparing your session…</p>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="grid min-h-dvh place-items-center px-5">
        <div className="max-w-sm space-y-4 text-center" role="alert">
          <p className="text-lg font-semibold">Something went wrong</p>
          <p className="text-sm text-muted-foreground">{error ?? "The session could not be loaded."}</p>
          <div className="flex justify-center gap-2">
            <Button
              onClick={() => {
                setLoading(true);
                setError(null);
                loadQuestion();
              }}
            >
              Try again
            </Button>
            <Button variant="outline" onClick={() => backTo("/")}>
              Back home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isChoice = question.answerFormat.kind === "choice";
  // On touch devices the in-app keypad stands in for the OS keyboard, which would resize the page on every open.
  const showKeypad = touchKeypad && !isChoice;
  const stacked = parseStacked(question.prompt);
  const flash = feedback ? (feedback.isCorrect ? "correct" : "wrong") : null;

  // The clock is the session clock when there is one, otherwise the per-question limit.
  const timer = secondsLeft !== null ? formatClock(secondsLeft) : questionLimit > 0 && questionLeft !== null && !feedback ? `${questionLeft}s` : null;
  const timerLow = secondsLeft !== null ? secondsLeft <= 10 : questionLeft !== null && questionLeft <= 3;
  const sub = targetCount ? `${Math.min(questionNumber, targetCount)} / ${targetCount}` : null;

  const submitButton = autoSubmits ? null : (
    <Button type="submit" form="answer-form" size="lg" className="w-full" disabled={!canSubmit}>
      {submitting ? (
        <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
      ) : (
        <>
          Submit
          <ArrowRight />
        </>
      )}
    </Button>
  );

  return (
    <>
      <GameFrame
        label="Practice question"
        header={
          <GameHeader
            onQuit={quit}
            timer={timer}
            timerLow={timerLow}
            sub={sub}
            soundOn={soundOn}
            onSoundChange={changeSound}
            onPause={togglePause}
            pauseDisabled={submitting}
          />
        }
        question={
          <div key={`${question.id}-${questionNumber}`} className={cn("animate-in fade-in duration-150 select-none", flash === "wrong" && "animate-shake")} aria-hidden={paused || undefined} aria-live="polite">
            {stacked ? <StackedQuestion rows={stacked} /> : <TextQuestion text={question.prompt} />}
          </div>
        }
        answer={
          <form id="answer-form" onSubmit={handleSubmit} data-timer-clear className="flex w-full flex-col items-center gap-2">
            {isChoice ? (
              <div className="grid w-full max-w-sm gap-2" role="group" aria-label={`Answer for ${question.prompt}`}>
                {question.choices?.map((choice, index) => {
                  const isPicked = feedback?.picked === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      disabled={submitting || feedback !== null || paused}
                      onClick={() => submitAttempt("answered", choice.value)}
                      className={cn(
                        "flex h-14 items-center justify-between rounded-xl border bg-secondary px-5 font-sans text-xl font-bold tabular-nums transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        !feedback && "border-border hover:border-foreground",
                        feedback && isPicked && (feedback.isCorrect ? "border-success bg-success-soft text-success" : "border-destructive bg-destructive-soft text-destructive"),
                        feedback && !isPicked && "opacity-60"
                      )}
                    >
                      <span>{choice.label}</span>
                      <span className="kbd" aria-hidden>
                        {index + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <AnswerInput
                ref={inputRef}
                inputMode={showKeypad ? "none" : inputModeFor(question.answerFormat)}
                // Read-only is what guarantees no OS keyboard; inputMode="none" alone is ignored by some keyboards.
                readOnly={showKeypad}
                disabled={submitting || feedback !== null || paused}
                value={answer}
                onChange={(e) => changeAnswer(sanitize(question.answerFormat, e.target.value))}
                flash={flash}
                autoFocus
                aria-label={`Answer for ${question.prompt}`}
              />
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {!showKeypad && submitButton && <div className="w-full max-w-sm">{submitButton}</div>}
          </form>
        }
        keypad={
          showKeypad && (
            <AnswerKeypad
              format={question.answerFormat}
              disabled={!canAsk}
              onKey={(key) => changeAnswer(sanitize(question.answerFormat, answer + key))}
              onBackspace={() => setAnswer((current) => current.slice(0, -1))}
              action={submitButton}
            />
          )
        }
      />

      {/* Paused: the question is hidden so the break cannot be used to work it out. */}
      {paused && (
        <div role="dialog" aria-modal="true" aria-label="Session paused" className="fixed inset-0 z-[80] grid place-items-center bg-background/95 px-5 backdrop-blur-sm">
          <div className="max-w-xs space-y-4 text-center">
            <p className="text-2xl font-semibold tracking-tight">Paused</p>
            <p className="text-sm text-muted-foreground">
              {isTimed ? "The clock is stopped. " : ""}Your progress is saved. Press Escape or the button to carry on.
            </p>
            <Button size="lg" onClick={togglePause} autoFocus>
              <Play />
              Resume
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
