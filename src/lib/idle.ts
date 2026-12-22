/**
 * Runs `fn` once the browser has a quiet moment (after the current frame and any pending input), and at the latest
 * after `timeout` ms. Background work (syncing, measuring) scheduled this way never delays a screen that is opening.
 * Returns a function that cancels the call. Browsers without `requestIdleCallback` (Safari) wait `fallbackMs` instead.
 */
export function whenIdle(fn: () => void, timeout: number, fallbackMs = 50): () => void {
  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(() => fn(), { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, Math.min(fallbackMs, timeout));
  return () => clearTimeout(id);
}
