"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { useTheme } from "next-themes";
import { Button, buttonVariants } from "@/components/ui/button";
import { CoinIcon, coinsLabel, formatCoins } from "@/features/rewards/components/coin-icon";
import { useWallet } from "@/features/rewards/components/use-wallet";
import { useWidgetPrefs } from "@/features/timer/components/use-widget-prefs";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Chip, ExercisePicker, Switch } from "@/components/form/choice-controls";
import { loadSoundPreference, saveSoundPreference } from "@/lib/sound-preference";
import {
  loadAutoSubmitPreference,
  loadCountdownPreference,
  loadKeypadLayout,
  saveAutoSubmitPreference,
  saveCountdownPreference,
  saveKeypadLayout,
  type KeypadLayout,
} from "@/lib/app-preferences";
import {
  CONFIGURABLE_SKILLS,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type ConfigurableSkill,
  type Settings,
} from "@/features/settings/lib/settings";
import { DIFFICULTY_META, EXERCISE_META, SKILL_META } from "@/features/skills/lib/meta";
import { DIFFICULTIES, EXERCISE_TYPES } from "@/features/skills/lib/types";
import { REVIEW_INTERVAL_DAYS } from "@/features/skills/lib/practice/spaced-repetition";
import { ALLOWED_DURATIONS, ALLOWED_QUESTION_COUNTS, MAX_RECENT_WINDOW, MAX_WEAK_FOCUS_PERCENT } from "@/lib/validation";

function SliderField({
  id,
  label,
  value,
  display,
  min,
  max,
  step,
  help,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  help: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id} className="text-sm font-medium max-sm:text-[17px]">
          {label}
        </Label>
        <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-medium tabular-nums">
          {display}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-secondary accent-foreground"
      />
      <p className="text-sm text-muted-foreground">{help}</p>
    </div>
  );
}

function ToggleField({
  id,
  label,
  help,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  help: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next === true)} className="mt-0.5" />
      <div className="space-y-1">
        <Label htmlFor={id} className="text-sm font-medium max-sm:text-[17px]">
          {label}
        </Label>
        <p className="text-sm text-muted-foreground">{help}</p>
      </div>
    </div>
  );
}

const sessionChoices = [
  ...ALLOWED_QUESTION_COUNTS.map((n) => ({ value: String(n), label: `${n} questions` })),
  { value: "endless", label: "Endless" },
  ...ALLOWED_DURATIONS.map((s) => ({ value: `timed:${s}`, label: s === 60 ? "Timed · 1 min" : s === 120 ? "Timed · 2 min" : `Timed · ${s} sec` })),
];

const timeLimits = [
  { value: 0, label: "Off" },
  { value: 10, label: "10 s" },
  { value: 20, label: "20 s" },
  { value: 30, label: "30 s" },
];

const exerciseOptions = (skill: ConfigurableSkill) =>
  EXERCISE_TYPES[skill].map((value) => ({ value, ...EXERCISE_META[skill][value] }));

/** On phones the sections are flat and edge to edge, like a native settings list: a small tracked label, then rows. */
const SECTION = "max-sm:gap-3 max-sm:rounded-none max-sm:bg-transparent max-sm:py-6 max-sm:shadow-none max-sm:border-b max-sm:border-border max-sm:overflow-visible";
const SECTION_TITLE = "max-sm:font-label max-sm:text-xs max-sm:font-semibold max-sm:tracking-[0.2em] max-sm:text-muted-foreground";

const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

/** Sound and theme apply at once and are shared by every skill and game, so they are only here and not on the setup screens. */
const subscribeNothing = () => () => {};

function AppearanceAndSound() {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser, so the chosen one is marked after mounting to keep the first render identical to the server's.
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const [sound, setSound] = useState(true);
  const [countdown, setCountdown] = useState(true);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [keypad, setKeypad] = useState<KeypadLayout>("telephone");
  const [clock, updateClock] = useWidgetPrefs();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSound(loadSoundPreference());
      setCountdown(loadCountdownPreference());
      setAutoSubmit(loadAutoSubmitPreference());
      setKeypad(loadKeypadLayout());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Card className={SECTION}>
      <CardHeader className="max-sm:px-0">
        <CardTitle className={SECTION_TITLE}>Sound, countdown, theme and clock</CardTitle>
        <CardDescription>For the whole app. These apply as soon as you change them.</CardDescription>
      </CardHeader>
      <CardContent className="max-sm:px-0 space-y-6">
        <Switch
          label="Display clock"
          hint="The floating study timer. Turning it off hides it (a running timer keeps going and still alerts you when time is up)."
          checked={mounted && !clock.hidden}
          onChange={(next) => updateClock({ ...clock, hidden: !next })}
        />
        <div className="border-t border-border" />
        <Switch
          label="Sound"
          hint="Every sound in the app: countdown, start and result cues, and the study timer alert. The mute buttons in practice and games change this same setting."
          checked={sound}
          onChange={(next) => {
            setSound(next);
            saveSoundPreference(next);
          }}
        />
        <div className="border-t border-border" />
        <Switch
          label="Start countdown (3-2-1)"
          hint="The 3-2-1 before a practice session, a game round or N-Back. Off starts straight away."
          checked={countdown}
          onChange={(next) => {
            setCountdown(next);
            saveCountdownPreference(next);
          }}
        />
        <div className="border-t border-border" />
        <Switch
          label="Auto-submit answers"
          hint="In practice, your typed answer is sent as soon as it has the right number of digits, with no Submit press. You can still press Submit or Enter."
          checked={autoSubmit}
          onChange={(next) => {
            setAutoSubmit(next);
            saveAutoSubmitPreference(next);
          }}
        />
        <div className="space-y-3 border-t border-border pt-6">
          <p className="text-sm font-medium max-sm:text-[17px]">Number pad (touch devices)</p>
          <div className="grid max-w-sm grid-cols-2 gap-2" role="group" aria-label="Number pad layout">
            {(["telephone", "calculator"] as const).map((value) => (
              <Chip
                key={value}
                active={keypad === value}
                onClick={() => {
                  setKeypad(value);
                  saveKeypadLayout(value);
                }}
              >
                {value === "telephone" ? "Telephone" : "Calculator"}
              </Chip>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Telephone puts 1-2-3 on top; Calculator puts 7-8-9 on top.</p>
        </div>
        <div className="space-y-3 border-t border-border pt-6">
          <p className="text-sm font-medium max-sm:text-[17px]">Theme</p>
          <div className="grid max-w-sm grid-cols-3 gap-2" role="group" aria-label="Theme">
            {THEMES.map(({ value, label }) => (
              <Chip key={value} active={mounted && theme === value} onClick={() => setTheme(value)}>
                {label}
              </Chip>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function WalletCard() {
  const { balance, ready } = useWallet();
  return (
    <Card className={SECTION}>
      <CardHeader className="max-sm:px-0">
        <CardTitle className={SECTION_TITLE}>Wallet</CardTitle>
        <CardDescription>Coins you have earned from practice and games.</CardDescription>
      </CardHeader>
      <CardContent className="max-sm:px-0 flex items-center justify-between gap-4">
        <span aria-label={ready ? coinsLabel(balance) : "Loading balance"} className="inline-flex items-center gap-2 font-mono text-lg font-semibold tabular-nums">
          <CoinIcon className="size-5" />
          {ready ? formatCoins(balance) : "…"}
        </span>
        <Link href="/rewards" className={buttonVariants({ variant: "outline" })}>
          Open Rewards Shop
        </Link>
      </CardContent>
    </Card>
  );
}

export default function SettingsForm() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");

  // Read from localStorage after mount to avoid a server/client hydration mismatch.
  useEffect(() => {
    const timer = setTimeout(() => setSettings(loadSettings()), 0);
    return () => clearTimeout(timer);
  }, []);

  const update = (patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setStatus("idle");
  };

  return (
    <div className="space-y-6">
      <AppearanceAndSound />

      <WalletCard />

      <Card className={SECTION}>
        <CardHeader className="max-sm:px-0">
          <CardTitle className={SECTION_TITLE}>Training behaviour</CardTitle>
          <CardDescription>
            Adjust how the adaptive algorithm selects questions. Applies to new sessions of every skill, including mistake reviews.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-0 space-y-8">
          <SliderField
            id="weak-focus"
            label="Focus on weaknesses"
            value={settings.weakFocusPercent}
            display={`${settings.weakFocusPercent}%`}
            min={0}
            max={MAX_WEAK_FOCUS_PERCENT}
            step={5}
            help="Share of questions drawn from your historically weakest questions (0 turns it off)."
            onChange={(v) => update({ weakFocusPercent: v })}
          />
          <div className="border-t border-border" />
          <SliderField
            id="recent-window"
            label="Avoid repeating the last"
            value={settings.recentWindow}
            display={`${settings.recentWindow} ${settings.recentWindow === 1 ? "question" : "questions"}`}
            min={0}
            max={MAX_RECENT_WINDOW}
            step={1}
            help="Prevents the same question from reappearing too soon (0 allows repeats)."
            onChange={(v) => update({ recentWindow: v })}
          />
          <div className="border-t border-border" />
          <div className="space-y-2">
            <p className="text-sm font-medium max-sm:text-[17px]">Spaced repetition</p>
            <p className="text-sm text-muted-foreground">
              Every skill uses the same five Leitner boxes. A question you answer correctly without a hint moves up a box and comes back after{" "}
              {REVIEW_INTERVAL_DAYS.join(", ")} days; a miss, skip or timeout sends it back to box 1. Due questions are favoured when picking what to ask.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className={SECTION}>
        <CardHeader className="max-sm:px-0">
          <CardTitle className={SECTION_TITLE}>Practice defaults</CardTitle>
          <CardDescription>What the setup screen starts with. You can still change it for each session.</CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-0 space-y-8">
          <div className="space-y-3">
            <p className="text-sm font-medium max-sm:text-[17px]">Difficulty</p>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Default difficulty">
              {DIFFICULTIES.map((d) => (
                <Chip key={d} active={settings.difficulty === d} onClick={() => update({ difficulty: d })}>
                  {DIFFICULTY_META[d].label}
                </Chip>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Used for percentages and fractions, and to choose the starting range for squares (1–20, 1–50 or 1–100).
            </p>
          </div>

          {CONFIGURABLE_SKILLS.map((skill) => (
            <div key={skill} className="space-y-3 border-t border-border pt-8">
              <p className="text-sm font-medium max-sm:text-[17px]">{SKILL_META[skill].title}: exercise types</p>
              <ExercisePicker
                options={exerciseOptions(skill)}
                selected={settings.enabledExercises[skill]}
                onChange={(types) => update({ enabledExercises: { ...settings.enabledExercises, [skill]: types } })}
              />
            </div>
          ))}

          <div className="space-y-3 border-t border-border pt-8">
            <p className="text-sm font-medium max-sm:text-[17px]">Default session</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Default session length">
              {sessionChoices.map(({ value, label }) => (
                <Chip key={value} active={settings.defaultSession === value} onClick={() => update({ defaultSession: value })} className="px-2 text-[13px]">
                  {label}
                </Chip>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className={SECTION}>
        <CardHeader className="max-sm:px-0">
          <CardTitle className={SECTION_TITLE}>Display and timing</CardTitle>
          <CardDescription>How the practice screen behaves. Animations follow your system&apos;s reduced-motion setting.</CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-0 space-y-8">
          <div className="space-y-3">
            <p className="text-sm font-medium max-sm:text-[17px]">Time limit per question</p>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Time limit per question">
              {timeLimits.map(({ value, label }) => (
                <Chip key={value} active={settings.questionTimeLimit === value} onClick={() => update({ questionTimeLimit: value })}>
                  {label}
                </Chip>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              A question left unanswered past the limit is recorded as timed out and returns to Box 1. Pausing stops this clock too.
            </p>
          </div>
          <div className="space-y-6 border-t border-border pt-8">
            <ToggleField
              id="show-explanations"
              label="Explain wrong answers"
              help="Show a short worked explanation after a miss and wait for Enter. Timed sessions never wait."
              checked={settings.showExplanations}
              onChange={(showExplanations) => update({ showExplanations })}
            />
            <ToggleField
              id="auto-advance"
              label="Auto-advance after correct answers"
              help="Move on to the next question right after a correct answer. Turn off to wait for Continue or Enter. Timed sessions always move on."
              checked={settings.autoAdvance}
              onChange={(autoAdvance) => update({ autoAdvance })}
            />
            <ToggleField
              id="allow-hints"
              label="Offer hints"
              help="Adds a Hint button (press ?). A correct answer after a hint counts as right, but does not move the question up a box."
              checked={settings.allowHints}
              onChange={(allowHints) => update({ allowHints })}
            />
            <ToggleField
              id="show-live-stats"
              label="Show live stats"
              help="Correct count, accuracy and streak along the bottom of the practice screen."
              checked={settings.showLiveStats}
              onChange={(showLiveStats) => update({ showLiveStats })}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <span role="status" className="mr-auto text-sm">
          {status === "saved" && (
            <span className="inline-flex items-center gap-1.5 text-success">
              <Check className="size-4" /> Saved
            </span>
          )}
          {status === "failed" && <span className="text-destructive">Could not save (browser storage unavailable)</span>}
        </span>
        <Button variant="outline" onClick={() => update(DEFAULT_SETTINGS)}>
          Reset to defaults
        </Button>
        <Button onClick={() => setStatus(saveSettings(settings) ? "saved" : "failed")}>Save settings</Button>
      </div>
    </div>
  );
}
