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
