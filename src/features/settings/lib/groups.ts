import type { Settings } from "@/features/settings/lib/settings";

/**
 * The settings are split into small pages, one per group, reached from the list at `/settings` (`/settings/<id>`).
 * `keys` are the saved practice settings a group edits: its Reset button puts only those back. Groups without keys
 * hold app preferences, which apply and save as soon as they change.
 */
export const SETTINGS_GROUPS = [
  {
    id: "appearance",
    section: "App",
    title: "Appearance",
    description: "Theme, home layout and the floating study clock.",
    keys: [],
  },
  {
    id: "sound-and-controls",
    section: "App",
    title: "Sound and controls",
    description: "Sound, 3-2-1 countdown, auto-submit and number pad.",
    keys: [],
  },
  {
    id: "screen-time",
    section: "App",
    title: "Screen time",
    description: "Break reminders after long stretches of play.",
    keys: [],
  },
  {
    id: "practice-screen",
    section: "Practice",
    title: "Practice screen",
    description: "Time limit, explanations, hints and live stats.",
    keys: ["questionTimeLimit", "showExplanations", "autoAdvance", "allowHints", "showLiveStats"],
  },
  {
    id: "practice-defaults",
    section: "Practice",
    title: "Practice defaults",
    description: "Difficulty, exercise types and session length.",
    keys: ["difficulty", "enabledExercises", "defaultSession"],
  },
  {
    id: "training",
    section: "Practice",
    title: "Training behaviour",
    description: "Weak-spot focus, repeats and spaced repetition.",
    keys: ["weakFocusPercent", "recentWindow"],
  },
] as const satisfies readonly { id: string; section: string; title: string; description: string; keys: readonly (keyof Settings)[] }[];

export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];
export type SettingsGroupId = SettingsGroup["id"];

export const settingsGroup = (id: string): SettingsGroup | undefined => SETTINGS_GROUPS.find((group) => group.id === id);

export const SETTINGS_GROUP_PATHS = SETTINGS_GROUPS.map((group) => `/settings/${group.id}`);

/** The group's own settings taken from `from`, everything else left as in `base`. */
export function withGroupValues(base: Settings, from: Settings, group: SettingsGroup): Settings {
  const next = { ...base };
  for (const key of group.keys) (next as Record<string, unknown>)[key] = from[key];
  return next;
}
