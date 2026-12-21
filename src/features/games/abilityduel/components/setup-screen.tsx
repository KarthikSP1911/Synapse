"use client";

import { Slider, Stepper } from "@/components/form/number-controls";
import { Chip, Switch } from "@/components/form/choice-controls";
import { PresetRow, SettingsStatus, SetupLayout, StartButton, type PresetOption } from "@/components/setup/setup-layout";
import {
  ABILITIES,
  ABILITY_HINT,
  ABILITY_LABEL,
  LIMITS,
  MIN_SPAN,
  configFor,
  defaultConfig,
  difficultyOf,
  summarizeConfig,
  type Ability,
  type Difficulty,
  type DuelConfig,
  type Format,
  type WrongRule,
} from "@/features/games/abilityduel/lib/config";
import { sameValue } from "@/lib/same-value";

const DIFFICULTY_OPTIONS: readonly PresetOption<Difficulty>[] = [
  { id: "easy", label: "Easy", description: "Small numbers and a slow, error-prone opponent." },
  { id: "medium", label: "Medium", description: "Two-digit numbers against a steady opponent." },
  { id: "hard", label: "Hard", description: "Three numbers up to 600 against a fast, accurate opponent." },
  { id: "custom", label: "Custom", description: "Set everything yourself. Changing any number, speed or timing switches to Custom." },
];

const FORMAT_OPTIONS: readonly PresetOption<Format>[] = [
  { id: "timed", label: "Timed", description: "Answer as many as you can before the clock ends. The higher score wins." },
  { id: "race", label: "Race", description: "The first to reach the target score wins." },
  { id: "rounds", label: "Rounds", description: "A fixed number of questions. The higher score wins." },
];

const WRONG_OPTIONS: readonly { id: WrongRule; label: string }[] = [
  { id: "lockout", label: "Lock me out" },
  { id: "forfeit", label: "Opponent scores" },
];

const minutes = (s: number) => (s % 60 === 0 ? `${s / 60} min` : `${s} s`);

/** Pick a difficulty and a format and start; Customize holds the abilities, number range, opponent and rules. */
export function SetupScreen({ config, onChange, onStart }: { config: DuelConfig; onChange: (config: DuelConfig) => void; onStart: (config: DuelConfig) => void }) {
  /** Applies a change; the difficulty becomes whatever the numbers, timing and opponent now amount to. */
  const edit = (change: Partial<DuelConfig>) => {
    const next = { ...config, ...change };
    onChange({ ...next, difficulty: difficultyOf(next) });
  };

  const chooseDifficulty = (difficulty: Difficulty) => {
    if (difficulty === "custom") onChange({ ...config, difficulty });
    else onChange(configFor(difficulty, config));
  };

  const toggleAbility = (ability: Ability) => {
    const on = config.abilities.includes(ability);
    if (on && config.abilities.length === 1) return;
    edit({ abilities: ABILITIES.filter((a) => (a === ability ? !on : config.abilities.includes(a))) });
  };

  const usesOperands = config.abilities.includes("gcd") || config.abilities.includes("lcm");

  return (
    <SetupLayout
      status={<SettingsStatus changed={!sameValue(config, defaultConfig())} onReset={() => onChange(defaultConfig())} />}
      quick={
        <div className="space-y-5">
          <PresetRow label="Difficulty" options={DIFFICULTY_OPTIONS} value={config.difficulty} onChange={chooseDifficulty} />
          <PresetRow label="Match" options={FORMAT_OPTIONS} value={config.format} onChange={(format) => onChange({ ...config, format })} />
        </div>
      }
      customized={config.difficulty === "custom"}
      customize={
        <>
          <div>
            <p className="text-sm font-medium">Abilities</p>
            <p className="text-xs text-muted-foreground">Which kinds of question are asked. At least one stays on.</p>
            <div role="group" aria-label="Abilities" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ABILITIES.map((a) => (
                <Chip key={a} active={config.abilities.includes(a)} onClick={() => toggleAbility(a)}>
                  {ABILITY_LABEL[a]}
                </Chip>
              ))}
            </div>
            <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              {config.abilities.map((a) => (
                <li key={a}>
                  <span className="font-medium text-foreground">{ABILITY_LABEL[a]}</span> · {ABILITY_HINT[a]}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <Slider
              label="Smallest number"
              value={config.minValue}
              min={LIMITS.minValue.min}
              max={Math.min(LIMITS.minValue.max, config.maxValue - MIN_SPAN)}
              step={1}
              onChange={(minValue) => edit({ minValue })}
              format={String}
            />
            <Slider
              label="Largest number"
              hint="Questions use numbers between the smallest and largest."
              value={config.maxValue}
              min={Math.max(LIMITS.maxValue.min, config.minValue + MIN_SPAN)}
              max={LIMITS.maxValue.max}
              step={1}
              onChange={(maxValue) => edit({ maxValue })}
              format={String}
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {usesOperands && (
              <Stepper label="Numbers in GCD / LCM" hint="Two or three numbers in each GCD and LCM question." value={config.operands} min={2} max={3} onChange={(operands) => edit({ operands: operands === 3 ? 3 : 2 })} />
            )}
            <Stepper label="Countdown" hint="Seconds before the first question" value={config.countdown} min={LIMITS.countdown.min} max={LIMITS.countdown.max} onChange={(countdown) => edit({ countdown })} format={(v) => `${v}s`} />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {config.format === "race" && <Stepper label="Score to win" value={config.target} min={LIMITS.target.min} max={LIMITS.target.max} onChange={(target) => edit({ target })} />}
            {config.format === "rounds" && <Stepper label="Rounds" value={config.rounds} min={LIMITS.rounds.min} max={LIMITS.rounds.max} onChange={(rounds) => edit({ rounds })} />}
            {config.format === "timed" && (
              <Slider label="Match length" value={config.matchSeconds} min={LIMITS.matchSeconds.min} max={LIMITS.matchSeconds.max} step={LIMITS.matchSeconds.step} onChange={(matchSeconds) => edit({ matchSeconds })} format={minutes} />
            )}
            <Slider
              label="Time per question"
              hint="A question nobody answers in this time is dropped with no point."
              value={config.questionSeconds}
              min={LIMITS.questionSeconds.min}
              max={LIMITS.questionSeconds.max}
              step={LIMITS.questionSeconds.step}
              onChange={(questionSeconds) => edit({ questionSeconds })}
              format={(v) => `${v} s`}
            />
          </div>

          <div className="grid gap-6 border-t border-border pt-5 sm:grid-cols-2">
            <Slider
              label="Opponent speed"
              hint="How long the opponent takes on a typical question, in seconds. Harder abilities and bigger numbers take it longer."
              value={config.botSeconds}
              min={LIMITS.botSeconds.min}
              max={LIMITS.botSeconds.max}
              step={LIMITS.botSeconds.step}
              onChange={(botSeconds) => edit({ botSeconds })}
              format={(v) => `${v} s`}
            />
            <Slider
              label="Opponent accuracy"
              hint="How often the opponent's answer is right. When it is wrong it is out of that round."
              value={config.botAccuracy}
              min={LIMITS.botAccuracy.min}
              max={LIMITS.botAccuracy.max}
              step={LIMITS.botAccuracy.step}
              onChange={(botAccuracy) => edit({ botAccuracy })}
              format={(v) => `${v}%`}
            />
          </div>

          <div className="grid gap-5 border-t border-border pt-5">
            <div>
              <p className="text-sm font-medium">When I answer wrongly</p>
              <div role="group" aria-label="When I answer wrongly" className="mt-2 grid grid-cols-2 gap-2">
                {WRONG_OPTIONS.map((o) => (
                  <Chip key={o.id} active={config.wrongRule === o.id} onClick={() => edit({ wrongRule: o.id })}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
            {config.wrongRule === "lockout" && (
              <Stepper label="Lockout" hint="Seconds you cannot answer after a wrong answer. The opponent can still answer." value={config.lockoutSeconds} min={LIMITS.lockoutSeconds.min} max={LIMITS.lockoutSeconds.max} onChange={(lockoutSeconds) => edit({ lockoutSeconds })} format={(v) => `${v}s`} />
            )}
            <Switch label="Numbers grow" hint="Questions start with smaller numbers and reach the full range by round 10." checked={config.ramp} onChange={(ramp) => edit({ ramp })} />
            {config.format !== "race" && <Switch label="Sudden death" hint="A tied match goes on until someone leads. Off, a tie is a draw." checked={config.suddenDeath} onChange={(suddenDeath) => edit({ suddenDeath })} />}
          </div>
        </>
      }
      summary={summarizeConfig(config)}
      action={<StartButton label="Start Ability Duel" onClick={() => onStart(config)} />}
    />
  );
}
