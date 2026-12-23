"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ChevronRight, RefreshCw } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CoinIcon, coinsLabel, formatCoins } from "@/features/rewards/components/coin-icon";
import { useWallet } from "@/features/rewards/components/use-wallet";
import { useViewerInfo } from "@/features/auth/components/viewer-provider";
import { useWidgetPrefs } from "@/features/timer/components/use-widget-prefs";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Chip, ExercisePicker, Switch } from "@/components/form/choice-controls";
import { rangeFillStyle } from "@/components/form/number-controls";
import { loadSoundPreference, saveSoundPreference } from "@/lib/sound-preference";
import {
  loadAutoSubmitPreference,
  loadCountdownPreference,
  loadHomeLayout,
  loadKeypadLayout,
  saveAutoSubmitPreference,
  saveCountdownPreference,
  saveHomeLayout,
  saveKeypadLayout,
  subscribeHomeLayout,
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
import { SETTINGS_GROUPS, settingsGroup, withGroupValues, type SettingsGroupId } from "@/features/settings/lib/groups";
import { BREAK_INTERVALS, DEFAULT_BREAK_REMINDER, loadBreakReminder, saveBreakReminder, subscribeBreakReminder } from "@/features/screentime/lib/preferences";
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
        className="range"
        style={rangeFillStyle(value, min, max)}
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

/** On phones a group's page is flat and edge to edge, like a native settings screen; from `sm` up it is one card. */
const PANEL = "max-sm:rounded-none max-sm:bg-transparent max-sm:py-2 max-sm:shadow-none max-sm:overflow-visible";
const ROW_LABEL = "text-sm font-medium max-sm:text-[17px]";

const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

const subscribeNothing = () => () => {};
/** Saved choices are only known in the browser, so they are marked after mounting to keep the first render identical to the server's. */
const useMounted = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <Card className={PANEL}>
      <CardContent className="max-sm:px-0 space-y-6">{children}</CardContent>
    </Card>
  );
}

const Divider = () => <div className="border-t border-border" />;

/** Theme, home layout and clock: shared by every skill and game, so they are only here and not on the setup screens. They apply at once. */
function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const layout = useSyncExternalStore(subscribeHomeLayout, loadHomeLayout, () => "classic" as const);
  const [clock, updateClock] = useWidgetPrefs();
  return (
    <Panel>
      <div className="space-y-3">
        <p className={ROW_LABEL}>Theme</p>
        <div className="grid max-w-sm grid-cols-3 gap-2" role="group" aria-label="Theme">
          {THEMES.map(({ value, label }) => (
            <Chip key={value} active={mounted && theme === value} onClick={() => setTheme(value)}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <Divider />
      <div className="space-y-3">
        <p className={ROW_LABEL}>Home layout</p>
        <div className="grid max-w-sm grid-cols-2 gap-2" role="group" aria-label="Home layout">
          {(["new", "classic"] as const).map((value) => (
            <Chip key={value} active={mounted && layout === value} onClick={() => saveHomeLayout(value)}>
              {value === "new" ? "New" : "Classic"}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">New leads with your coins and shortcuts, then what you played last and more to play; Classic shows the four category tabs.</p>
      </div>
      <Divider />
      <Switch
        label="Display clock"
        hint="Show the floating study timer. Hiding it doesn't stop it."
        checked={mounted && !clock.hidden}
        onChange={(next) => updateClock({ ...clock, hidden: !next })}
      />
    </Panel>
  );
}

/** Sound, countdown, auto-submit and number pad: for the whole app, applied as soon as they change. */
function SoundAndControlsSettings() {
  const [sound, setSound] = useState(true);
  const [countdown, setCountdown] = useState(true);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [keypad, setKeypad] = useState<KeypadLayout>("telephone");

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
    <Panel>
      <Switch
        label="Sound"
        hint="All app sounds. The mute buttons change this too."
        checked={sound}
        onChange={(next) => {
          setSound(next);
          saveSoundPreference(next);
        }}
      />
      <Divider />
      <Switch
        label="Start countdown (3-2-1)"
        hint="A 3-2-1 before each session or round."
        checked={countdown}
        onChange={(next) => {
          setCountdown(next);
          saveCountdownPreference(next);
        }}
      />
      <Divider />
      <Switch
        label="Auto-submit answers"
        hint="Submit as soon as the answer has enough digits."
        checked={autoSubmit}
        onChange={(next) => {
          setAutoSubmit(next);
          saveAutoSubmitPreference(next);
        }}
      />
      <div className="space-y-3 border-t border-border pt-6">
        <p className={ROW_LABEL}>Number pad (touch devices)</p>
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
    </Panel>
  );
}

/** Break reminders: off by default; when on, a note after a game that ends a long stretch of continuous play. */
function ScreenTimeSettings() {
  const reminder = useSyncExternalStore(subscribeBreakReminder, loadBreakReminder, () => DEFAULT_BREAK_REMINDER);
  return (
    <Panel>
      <Switch
        label="Break reminders"
        hint="A short note when a game or drill ends after a long stretch of play. It never interrupts a game. A gap of 5 minutes or more starts the count again."
        checked={reminder.on}
        onChange={(on) => saveBreakReminder({ ...reminder, on })}
      />
      <div className="space-y-3 border-t border-border pt-6">
        <p className={ROW_LABEL}>Remind me after</p>
        <div className="grid max-w-sm grid-cols-5 gap-2" role="group" aria-label="Remind me after">
          {BREAK_INTERVALS.map((minutes) => (
            <Chip key={minutes} active={reminder.minutes === minutes} disabled={!reminder.on} onClick={() => saveBreakReminder({ ...reminder, minutes })} className="px-1">
              {minutes} min
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          See how long you play each game on the{" "}
          <Link href="/screen-time" className="font-medium text-link underline-offset-4 hover:underline">
            Screen time
          </Link>{" "}
          page.
        </p>
      </div>
    </Panel>
  );
}

type Update = (patch: Partial<Settings>) => void;

function PracticeScreenFields({ settings, update }: { settings: Settings; update: Update }) {
  return (
    <>
      <div className="space-y-3">
        <p className={ROW_LABEL}>Time limit per question</p>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Time limit per question">
          {timeLimits.map(({ value, label }) => (
            <Chip key={value} active={settings.questionTimeLimit === value} onClick={() => update({ questionTimeLimit: value })}>
              {label}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">Unanswered in time counts as a miss.</p>
      </div>
      <div className="space-y-6 border-t border-border pt-6">
        <ToggleField
          id="show-explanations"
          label="Explain wrong answers"
          help="Show a worked answer after a miss."
          checked={settings.showExplanations}
          onChange={(showExplanations) => update({ showExplanations })}
        />
        <ToggleField
          id="auto-advance"
          label="Auto-advance after correct answers"
          help="Go to the next question after a correct answer."
          checked={settings.autoAdvance}
          onChange={(autoAdvance) => update({ autoAdvance })}
        />
        <ToggleField
          id="allow-hints"
          label="Offer hints"
          help="Adds a Hint button (press ?). Hinted answers count but don't level up."
          checked={settings.allowHints}
          onChange={(allowHints) => update({ allowHints })}
        />
        <ToggleField
          id="show-live-stats"
          label="Show live stats"
          help="Score, accuracy and streak during practice."
          checked={settings.showLiveStats}
          onChange={(showLiveStats) => update({ showLiveStats })}
        />
      </div>
    </>
  );
}

function PracticeDefaultsFields({ settings, update }: { settings: Settings; update: Update }) {
  return (
    <>
      <div className="space-y-3">
        <p className={ROW_LABEL}>Difficulty</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Default difficulty">
          {DIFFICULTIES.map((d) => (
            <Chip key={d} active={settings.difficulty === d} onClick={() => update({ difficulty: d })}>
              {DIFFICULTY_META[d].label}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">For percentages, fractions and squares.</p>
      </div>
      {CONFIGURABLE_SKILLS.map((skill) => (
        <div key={skill} className="space-y-3 border-t border-border pt-6">
          <p className={ROW_LABEL}>{SKILL_META[skill].title}: exercise types</p>
          <ExercisePicker
            options={exerciseOptions(skill)}
            selected={settings.enabledExercises[skill]}
            onChange={(types) => update({ enabledExercises: { ...settings.enabledExercises, [skill]: types } })}
          />
        </div>
      ))}
      <div className="space-y-3 border-t border-border pt-6">
        <p className={ROW_LABEL}>Default session</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Default session length">
          {sessionChoices.map(({ value, label }) => (
            <Chip key={value} active={settings.defaultSession === value} onClick={() => update({ defaultSession: value })} className="px-2 text-[13px]">
              {label}
            </Chip>
          ))}
        </div>
      </div>
    </>
  );
}

function TrainingFields({ settings, update }: { settings: Settings; update: Update }) {
  return (
    <>
      <SliderField
        id="weak-focus"
        label="Focus on weaknesses"
        value={settings.weakFocusPercent}
        display={`${settings.weakFocusPercent}%`}
        min={0}
        max={MAX_WEAK_FOCUS_PERCENT}
        step={5}
        help="Share of questions from your weakest (0 = off)."
        onChange={(v) => update({ weakFocusPercent: v })}
      />
      <Divider />
      <SliderField
        id="recent-window"
        label="Avoid repeating the last"
        value={settings.recentWindow}
        display={`${settings.recentWindow} ${settings.recentWindow === 1 ? "question" : "questions"}`}
        min={0}
        max={MAX_RECENT_WINDOW}
        step={1}
        help="Gap before a question can repeat (0 = none)."
        onChange={(v) => update({ recentWindow: v })}
      />
      <Divider />
      <div className="space-y-2">
        <p className={ROW_LABEL}>Spaced repetition</p>
        <p className="text-sm text-muted-foreground">Right answers come back after {REVIEW_INTERVAL_DAYS.join(", ")} days. A miss starts over.</p>
      </div>
    </>
  );
}

const PRACTICE_FIELDS = {
  "practice-screen": PracticeScreenFields,
  "practice-defaults": PracticeDefaultsFields,
  training: TrainingFields,
} as const;

/** One of the practice groups: edits a copy of the saved settings, and Save writes it. Reset puts back only this group's defaults. */
function PracticeSettings({ id }: { id: keyof typeof PRACTICE_FIELDS }) {
  const group = settingsGroup(id)!;
  const Fields = PRACTICE_FIELDS[id];
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");

  // Read from localStorage after mount to avoid a server/client hydration mismatch.
  useEffect(() => {
    const timer = setTimeout(() => setSettings(loadSettings()), 0);
    return () => clearTimeout(timer);
  }, []);

  const update: Update = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setStatus("idle");
  };

  return (
    <div className="space-y-6">
      <Panel>
        <Fields settings={settings} update={update} />
      </Panel>
      {/* The buttons never move: on phones the "Saved" line has its own fixed-height row under them, beside them from `sm` up. */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <span role="status" className="flex min-h-5 items-center text-sm sm:mr-auto">
          {status === "saved" && (
            <span className="inline-flex items-center gap-1.5 text-success">
              <Check className="size-4" /> Saved
            </span>
          )}
          {status === "failed" && <span className="text-destructive">Could not save (browser storage unavailable)</span>}
        </span>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Button variant="outline" onClick={() => update(withGroupValues(settings, DEFAULT_SETTINGS, group))}>
            Reset to defaults
          </Button>
          <Button onClick={() => setStatus(saveSettings(settings) ? "saved" : "failed")}>Save settings</Button>
        </div>
      </div>
    </div>
  );
}

/** The page of one settings group (`/settings/<id>`). */
export function SettingsGroupPanel({ id }: { id: SettingsGroupId }) {
  if (id === "appearance") return <AppearanceSettings />;
  if (id === "sound-and-controls") return <SoundAndControlsSettings />;
  if (id === "screen-time") return <ScreenTimeSettings />;
  return <PracticeSettings id={id} />;
}

/** A row of the settings list: a title over a one-line summary, and a chevron. One line each, so a summary filled in after mounting moves nothing. */
function MenuRow({ href, title, summary }: { href: string; title: string; summary: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-4 px-0 py-4 transition-colors sm:rounded-xl sm:px-4 [@media(hover:hover)]:sm:hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium max-sm:text-[17px]">{title}</span>
          <span className="mt-1 block truncate text-sm text-muted-foreground">{summary}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-foreground/80" aria-hidden />
      </Link>
    </li>
  );
}

function MenuSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section aria-label={label} className="space-y-1">
      <h2 className="font-label text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:px-4">{label}</h2>
      <Card className="max-sm:rounded-none max-sm:bg-transparent max-sm:py-0 max-sm:shadow-none sm:py-2">
        <ul className="divide-y divide-border sm:px-2">{children}</ul>
      </Card>
    </section>
  );
}

function WalletSummary() {
  const { balance, ready } = useWallet();
  return (
    <span aria-label={ready ? coinsLabel(balance) : "Loading balance"} className="inline-flex items-center gap-1.5">
      <CoinIcon className="size-3.5" />
      <span className="font-mono tabular-nums">{ready ? formatCoins(balance) : "…"}</span>
      <span>· Rewards Shop</span>
    </span>
  );
}

const subscribeOnline = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

/** Waits at most this long for the service worker to look for a new version before reloading anyway. */
const UPDATE_CHECK_MS = 4000;

/**
 * Reload: the installed app has no pull-to-refresh, so this is the way to pick up a new version. It asks the
 * service worker to check for one first (a new worker takes over at once, see `public/sw.js`), then reloads.
 * Practice not yet uploaded is kept on the device, so reloading loses nothing.
 */
function ReloadRow() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [busy, setBusy] = useState(false);
  const reload = async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      await Promise.race([registration?.update(), new Promise((resolve) => setTimeout(resolve, UPDATE_CHECK_MS))]);
    } catch {
      // No worker or the check failed: a plain reload still fetches the newest pages.
    }
    window.location.reload();
  };
  return (
    <li className="flex items-center gap-4 px-0 py-4 sm:px-4">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium max-sm:text-[17px]">Check for updates</span>
        <span className="mt-1 block truncate text-sm text-muted-foreground">{online ? "Reload to get the newest version." : "You're offline. Connect to update."}</span>
      </span>
      <Button variant="outline" size="sm" onClick={reload} disabled={busy || !online}>
        <RefreshCw className={cn(busy && "animate-spin")} aria-hidden />
        {busy ? "Reloading…" : "Reload"}
      </Button>
    </li>
  );
}

/** `/settings`: the groups as a list, like a native settings screen. Each row opens that group's page. */
export default function SettingsMenu() {
  const viewer = useViewerInfo();
  const sections = [...new Set(SETTINGS_GROUPS.map((group) => group.section))];
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <MenuSection key={section} label={section}>
          {SETTINGS_GROUPS.filter((group) => group.section === section).map((group) => (
            <MenuRow key={group.id} href={`/settings/${group.id}`} title={group.title} summary={group.description} />
          ))}
        </MenuSection>
      ))}
      <MenuSection label="Account">
        <MenuRow href="/profile" title="Profile" summary="Your streak, activity and progress by skill." />
        <MenuRow href="/rewards" title="Wallet" summary={<WalletSummary />} />
        {/* Known from the server-rendered layout, so the row is there from the first paint and never pops in. */}
        {viewer.kind === "user" && <MenuRow href="/profile/recovery" title="Recovery code" summary="Resets a forgotten password, no email needed." />}
      </MenuSection>
      <MenuSection label="Updates">
        <ReloadRow />
      </MenuSection>
    </div>
  );
}
