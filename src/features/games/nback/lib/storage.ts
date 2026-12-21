import { nbackPerformance } from "@/features/rating/lib/performance";
import { markTutorialSeen as sharedMarkTutorialSeen, tutorialSeen as sharedTutorialSeen } from "@/features/games/shared/lib/tutorial-seen";
import { createLocalHistory, type Stored } from "@/features/games/shared/lib/history/local";
import { nbackCounts } from "@/features/progress/lib/streak";
import { dataOrNull } from "@/lib/records";
import { readSettings } from "./config";
import { parseSessionData } from "./records";
import { sessionGrants } from "./rewards";
import { DEFAULT_CONFIG, type NBackConfig, type SessionData } from "./types";

/**
 * N-Back data on this device: finished sessions (completed or Game Over; a quit session is never saved), kept and
 * uploaded like the other games' history (see `src/features/games/shared/lib/history/local.ts`), and the settings
 * the player last used. Saving a session also pays its coins and notes the day for the streak, both once per
 * session id, so saving it twice changes nothing.
 */

export type StoredSession = Stored<SessionData>;

export const nbackHistory = createLocalHistory<SessionData>({
  rating: nbackPerformance,
  ratingKey: "game:nback",
  suffix: "nback",
  parse: dataOrNull(parseSessionData),
  countsAsActivity: nbackCounts,
  grants: sessionGrants,
});

export const loadHistory = nbackHistory.load;
export const saveSession = nbackHistory.save;

const SETTINGS_KEY = "mathz:nback:settings";

/** The settings the player last used; anything missing or invalid falls back to the defaults. */
export function loadSettings(): NBackConfig {
  try {
    return readSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null"));
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveSettings(config: NBackConfig): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(config));
  } catch {
    // Remembering the settings is a convenience only.
  }
}

/** Whether the "how it works" tutorial has been shown before (the same per-device flag every game's tutorial uses). */
export const tutorialSeen = (): boolean => sharedTutorialSeen("nback");

export const markTutorialSeen = (): void => sharedMarkTutorialSeen("nback");
