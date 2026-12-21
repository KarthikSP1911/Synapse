"use client";

import { useEffect, useState } from "react";

const SHOW_MS = 1600;

const GLASS = "M26 18H74C74 42 58 48 58 60C58 72 74 78 74 102H26C26 78 42 72 42 60C42 48 26 42 26 18Z";
const SAND = "#ffc9a3";
const SAND_TOP = "#ff7a14";

/** A cartoon hourglass that rocks, drains, then flips. Both halves are the same shape, so the flip lines up with the start. */
function Hourglass() {
  return (
    <svg viewBox="0 0 100 124" className="h-48 w-40 overflow-visible" aria-hidden>
      <defs>
        <clipPath id="hg-glass"><path d={GLASS} /></clipPath>
        <clipPath id="hg-upper"><rect x="0" y="0" width="100" height="60" /></clipPath>
        <clipPath id="hg-lower"><rect x="0" y="60" width="100" height="64" /></clipPath>
      </defs>
      <ellipse className="hg-shadow" cx="50" cy="118" rx="32" ry="4.5" fill="#000" />
      <g className="hg-rock">
        <g className="hg-spin">
          <path d={GLASS} fill="#c8f98e" />
          <g clipPath="url(#hg-glass)">
            <g clipPath="url(#hg-upper)">
              <g className="hg-top">
                <rect x="0" y="18" width="100" height="42" fill={SAND} />
                <rect x="0" y="18" width="100" height="8" fill={SAND_TOP} />
              </g>
            </g>
            <g clipPath="url(#hg-lower)">
              <g className="hg-bottom">
                <rect x="0" y="60" width="100" height="44" fill={SAND} />
                <rect x="0" y="60" width="100" height="8" fill={SAND_TOP} />
              </g>
            </g>
            <rect className="hg-stream" x="49" y="52" width="2.4" height="52" fill={SAND_TOP} />
            <ellipse cx="38" cy="30" rx="5" ry="8" fill="#fff" fillOpacity="0.6" transform="rotate(12 38 30)" />
          </g>
          <path d={GLASS} fill="none" stroke="#5f8f2f" strokeWidth="4" strokeLinejoin="round" />
          <rect x="18" y="8" width="64" height="11" rx="5.5" fill="#a6e84a" stroke="#3f6212" strokeWidth="3" />
          <rect x="18" y="101" width="64" height="11" rx="5.5" fill="#a6e84a" stroke="#3f6212" strokeWidth="3" />
          <path className="hg-swoosh" d="M14 40C4 56 6 78 20 92" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Shows "Calculating result…" for a moment, then the result. It plays once per `id` in a tab, so reopening a
 * finished session shows the result at once. Nothing is computed here; the wait is only a beat before the reveal.
 */
export function ResultReveal({ id, children }: { id: string; children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const key = `result-seen:${id}`;
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
    } catch {
      // Storage unavailable: play the animation every time.
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Marked as seen only once it has played, so a remount in the middle (React strict mode in development) does not skip it.
    const timer = setTimeout(
      () => {
        try {
          sessionStorage.setItem(key, "1");
        } catch {
          // Nothing to remember it with.
        }
        setReady(true);
      },
      seen || reduced ? 0 : SHOW_MS
    );
    return () => clearTimeout(timer);
  }, [id]);

  if (ready) return <>{children}</>;
  return (
    <div className="grid min-h-[70dvh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-6">
        <Hourglass />
        <p className="text-lg font-semibold tracking-tight text-grade-pace">
          Calculating result
          <span aria-hidden>
            <span className="hg-dot">.</span>
            <span className="hg-dot">.</span>
            <span className="hg-dot">.</span>
          </span>
          <span className="sr-only">…</span>
        </p>
      </div>
    </div>
  );
}
