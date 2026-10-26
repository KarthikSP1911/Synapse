/**
 * Whether the tutorial of a game has been shown on this device. One plain flag per game (`mathz:<game>:tutorial`), like the other
 * per-device preferences. Storage that cannot be read counts as "seen", so a blocked browser never traps anyone in a tutorial.
 */

export type TutorialGame = "queens" | "zip" | "patches" | "nback";

export const tutorialKey = (game: TutorialGame): string => `mathz:${game}:tutorial`;

export function tutorialSeen(game: TutorialGame, storage: Pick<Storage, "getItem"> | null = browserStorage()): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(tutorialKey(game)) === "seen";
  } catch {
    return true;
  }
}

export function markTutorialSeen(game: TutorialGame, storage: Pick<Storage, "setItem"> | null = browserStorage()): void {
  try {
    storage?.setItem(tutorialKey(game), "seen");
  } catch {
    // Not remembered; the tutorial is offered again next time.
  }
}

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
