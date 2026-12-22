/**
 * Two more app-wide switches kept on this device next to the sound setting: the 3-2-1 before a session or round, and
 * submitting a typed answer on its own once it is complete. Both are on until the person turns them off in Settings.
 */

const COUNTDOWN_KEY = "mathz:countdown";
const AUTO_SUBMIT_KEY = "mathz:autosubmit";

function load(key: string): boolean {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return true;
  }
}

function save(key: string, enabled: boolean): void {
  try {
    localStorage.setItem(key, enabled ? "on" : "off");
  } catch {
    // Remembering the choice is a convenience only.
  }
}

export const loadCountdownPreference = (): boolean => load(COUNTDOWN_KEY);
export const saveCountdownPreference = (enabled: boolean): void => save(COUNTDOWN_KEY, enabled);
export const loadAutoSubmitPreference = (): boolean => load(AUTO_SUBMIT_KEY);
export const saveAutoSubmitPreference = (enabled: boolean): void => save(AUTO_SUBMIT_KEY, enabled);

export type KeypadLayout = "telephone" | "calculator";

const KEYPAD_KEY = "mathz:keypad";
const KEYPAD_EVENT = "mathz:keypad-change";

export function loadKeypadLayout(): KeypadLayout {
  try {
    return localStorage.getItem(KEYPAD_KEY) === "calculator" ? "calculator" : "telephone";
  } catch {
    return "telephone";
  }
}

export function saveKeypadLayout(layout: KeypadLayout): void {
  try {
    localStorage.setItem(KEYPAD_KEY, layout);
  } catch {
    // Remembering the choice is a convenience only.
  }
  window.dispatchEvent(new Event(KEYPAD_EVENT));
}

export function subscribeKeypadLayout(onChange: () => void): () => void {
  window.addEventListener(KEYPAD_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(KEYPAD_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** How the home screen lists the skills and games: "classic" is the category tabs, "new" a feed that leads with what you play. */
export type HomeLayout = "new" | "classic";

const HOME_LAYOUT_KEY = "mathz:home-layout";
const HOME_LAYOUT_EVENT = "mathz:home-layout-change";
/**
 * The same choice as a cookie, so the server renders the chosen layout and the home screen does not open as Classic and
 * then switch. localStorage stays the source of truth; the cookie follows it.
 */
export const HOME_LAYOUT_COOKIE = "mathz-home-layout";

export const parseHomeLayout = (value: string | undefined | null): HomeLayout => (value === "new" ? "new" : "classic");

function writeLayoutCookie(layout: HomeLayout): void {
  try {
    document.cookie = `${HOME_LAYOUT_COOKIE}=${layout}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Without the cookie the page still shows the right layout, only after a flash.
  }
}

/** Brings the cookie in line with the saved choice (for choices made before the cookie existed, or cookies cleared). */
export function syncHomeLayoutCookie(): void {
  const layout = loadHomeLayout();
  const current = document.cookie.split("; ").find((c) => c.startsWith(`${HOME_LAYOUT_COOKIE}=`))?.slice(HOME_LAYOUT_COOKIE.length + 1);
  if (current !== layout) writeLayoutCookie(layout);
}

export function loadHomeLayout(): HomeLayout {
  try {
    return parseHomeLayout(localStorage.getItem(HOME_LAYOUT_KEY));
  } catch {
    return "classic";
  }
}

export function saveHomeLayout(layout: HomeLayout): void {
  try {
    localStorage.setItem(HOME_LAYOUT_KEY, layout);
  } catch {
    // Remembering the choice is a convenience only.
  }
  writeLayoutCookie(layout);
  window.dispatchEvent(new Event(HOME_LAYOUT_EVENT));
}

export function subscribeHomeLayout(onChange: () => void): () => void {
  window.addEventListener(HOME_LAYOUT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(HOME_LAYOUT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
