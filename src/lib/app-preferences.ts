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

export function loadHomeLayout(): HomeLayout {
  try {
    return localStorage.getItem(HOME_LAYOUT_KEY) === "new" ? "new" : "classic";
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
