import { CATEGORIES, type GameId } from "@/features/home/lib/categories";
import { SKILL_META } from "@/features/skills/lib/meta";
import { isSkill, type Skill } from "@/features/skills/lib/types";
import { ACCENT, type AccentId } from "@/lib/accent";

/**
 * What a stretch of screen time was spent on: one of the games or one practice drill. Stored as a short id so the
 * device and the account agree on it. Time on menus and other pages is not counted; records of it from earlier
 * versions ("app") no longer parse, so they drop out on the device and are skipped when read from the account.
 */
export type ActivityId = `game:${GameId}` | `practice:${Skill}`;

const GAME_TITLES = new Map<string, string>(
  CATEGORIES.flatMap((category) => category.items).flatMap((item): [string, string][] => (item.gameId ? [[item.gameId, item.title]] : []))
);

export const gameActivity = (game: GameId): ActivityId => `game:${game}`;
export const practiceActivity = (skill: Skill): ActivityId => `practice:${skill}`;

export function isActivityId(value: unknown): value is ActivityId {
  if (typeof value !== "string") return false;
  if (value.startsWith("game:")) return GAME_TITLES.has(value.slice(5));
  if (value.startsWith("practice:")) return isSkill(value.slice(9));
  return false;
}

export function activityLabel(activity: ActivityId): string {
  if (activity.startsWith("practice:")) return `${SKILL_META[activity.slice(9) as Skill].title} practice`;
  return GAME_TITLES.get(activity.slice(5)) ?? activity;
}

/** The accent that owns this activity. */
export const activityAccent = (activity: ActivityId): AccentId => activity.slice(activity.indexOf(":") + 1) as AccentId;

/** Neutral grey for the "Other" stack. */
export const NEUTRAL_COLOR = "#94A3B8";

export const activityColor = (activity: ActivityId): string => ACCENT[activityAccent(activity)];
