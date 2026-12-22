import { CATEGORIES, type GameId } from "@/features/home/lib/categories";
import { SKILL_META } from "@/features/skills/lib/meta";
import { isSkill, type Skill } from "@/features/skills/lib/types";
import { ACCENT, type AccentId } from "@/lib/accent";

/**
 * What a stretch of screen time was spent on: one of the games, one practice drill, or the rest of the app (menus, the
 * hub, Progress, Settings, ...). Stored as a short id so the device and the account agree on it.
 */
export type ActivityId = `game:${GameId}` | `practice:${Skill}` | "app";

export const APP_ACTIVITY = "app" as const;

const GAME_TITLES = new Map<string, string>(
  CATEGORIES.flatMap((category) => category.items).flatMap((item): [string, string][] => (item.gameId ? [[item.gameId, item.title]] : []))
);

export const gameActivity = (game: GameId): ActivityId => `game:${game}`;
export const practiceActivity = (skill: Skill): ActivityId => `practice:${skill}`;

export function isActivityId(value: unknown): value is ActivityId {
  if (value === APP_ACTIVITY) return true;
  if (typeof value !== "string") return false;
  if (value.startsWith("game:")) return GAME_TITLES.has(value.slice(5));
  if (value.startsWith("practice:")) return isSkill(value.slice(9));
  return false;
}

/** Games and drills count as play (sessions, break reminders); the rest of the app does not. */
export const isPlay = (activity: ActivityId): boolean => activity !== APP_ACTIVITY;

export function activityLabel(activity: ActivityId): string {
  if (activity === APP_ACTIVITY) return "Menus & other pages";
  if (activity.startsWith("practice:")) return `${SKILL_META[activity.slice(9) as Skill].title} practice`;
  return GAME_TITLES.get(activity.slice(5)) ?? activity;
}

/** The accent that owns this activity, or null for the rest of the app. */
export function activityAccent(activity: ActivityId): AccentId | null {
  if (activity === APP_ACTIVITY) return null;
  return activity.slice(activity.indexOf(":") + 1) as AccentId;
}

/** Neutral grey for menus and for the "Other" stack. */
export const NEUTRAL_COLOR = "#94A3B8";

export const activityColor = (activity: ActivityId): string => {
  const accent = activityAccent(activity);
  return accent ? ACCENT[accent] : NEUTRAL_COLOR;
};
