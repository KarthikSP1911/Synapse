/**
 * In-app back controls that agree with the phone's back button and back swipe.
 *
 * A back arrow that is a plain link adds a page to the history, so the phone's back then returns to the screen the
 * arrow left: open a result, tap back to the skill, press the phone's back, and the result is there again. Instead an
 * arrow steps back through the history when the page before is the one it points to, and otherwise replaces the
 * current page, so the history never builds up a loop.
 *
 * The page before is read from the Navigation API (`navigation.entries()`), which knows the real history. Browsers
 * without it get the replace, which still never loops.
 */

interface NavigationEntryLike {
  url: string | null;
}

interface NavigationLike {
  currentEntry: { index: number } | null;
  entries(): NavigationEntryLike[];
}

/** The URL of the history entry before this one, when the browser can tell. */
export function previousEntryUrl(): URL | null {
  if (typeof window === "undefined") return null;
  const nav = (window as Window & { navigation?: NavigationLike }).navigation;
  const index = nav?.currentEntry?.index ?? -1;
  if (!nav || index < 1) return null;
  const url = nav.entries()[index - 1]?.url;
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/**
 * Whether `href` is where the browser's back would go. A target without a query matches whatever query the page
 * before had (going back to "/?tab=games" for "/" keeps the tab); a target with one must match it exactly.
 */
export function matchesPrevious(href: string, previous: URL | null, current: string): boolean {
  if (!previous) return false;
  const target = new URL(href, current);
  if (previous.origin !== target.origin || previous.pathname !== target.pathname) return false;
  return target.search === "" || previous.search === target.search;
}

export const isPreviousEntry = (href: string): boolean => typeof window !== "undefined" && matchesPrevious(href, previousEntryUrl(), window.location.href);
