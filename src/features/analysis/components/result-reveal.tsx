"use client";

import { useEffect, useState } from "react";

const SHOW_MS = 1600;

// Two round bulbs meeting at a thin neck. The outline is the same turned upside down, so the flip lines up with the start.
const GLASS =
  "M32 18H68C80 22 82 40 70 50C63 55 54 57 53 60C54 63 63 65 70 70C82 80 80 98 68 102H32C20 98 18 80 30 70C37 65 46 63 47 60C46 57 37 55 30 50C18 40 20 22 32 18Z";
const GLASS_FILL = "#c6f68f";
const GLASS_EDGE = "#8bcf4f";
const CAP_FACE = "#b2ef62";
const CAP_RING = "#8fd544";
const CAP_SIDE = "#2c4211";
const SAND = "#ffd3b6";
const SAND_TOP = "#ff7a14";

/**
 * One end cap: a lime disc seen from a little above, so its lit face is on the screen's upper side and its dark
 * rim shows underneath. `flip` draws it the other way up (lit face at the bottom), which is how it must look in the
 * glass's own frame once the glass has turned over.
 */
function Cap({ cy, flip }: { cy: number; flip?: boolean }) {
  const face = flip ? cy + 2.5 : cy - 2.5;
  const rim = flip ? cy - 2.5 : cy + 2.5;
  return (
    <g>
      <ellipse cx="50" cy={rim} rx="38" ry="7" fill={CAP_SIDE} />
      <rect x="12" y={cy - 2.5} width="76" height="5" fill={CAP_SIDE} />
      <ellipse cx="50" cy={face} rx="38" ry="7" fill={CAP_FACE} />
      <ellipse cx="50" cy={face} rx="25" ry="3.8" fill="none" stroke={CAP_RING} strokeWidth="1.6" />
    </g>
  );
}

/**
 * A cartoon hourglass that rocks on a tilt, drains, then flips. The glass and sand are the same turned upside down;
 * the caps swap to their flipped drawing while the glass lies on its side (`hg-face-*`), so the loop has no seam.
 * The shine and the swoosh stay put outside the turning glass, as light and motion lines would.
 */
function Hourglass() {
  return (
    <svg viewBox="0 0 100 124" className="h-52 w-44 overflow-visible" aria-hidden>
      <defs>
        <clipPath id="hg-glass"><path d={GLASS} /></clipPath>
        <clipPath id="hg-upper"><rect x="0" y="0" width="100" height="60" /></clipPath>
        <clipPath id="hg-lower"><rect x="0" y="60" width="100" height="64" /></clipPath>
      </defs>
      {/* The rest tilt (16°) leans the glass right of its base, so the whole drawing is shifted left to put the tilted glass, not its base, on the centre line. */}
      <g transform="translate(-14 0)">
      <ellipse className="hg-shadow" cx="48" cy="121" rx="30" ry="4" fill="#000" />
      <g className="hg-rock">
        <g className="hg-spin">
          <path d={GLASS} fill={GLASS_FILL} />
          <g clipPath="url(#hg-glass)">
            <g clipPath="url(#hg-upper)">
              <g className="hg-top">
                <rect x="0" y="18" width="100" height="42" fill={SAND} />
                <rect x="0" y="18" width="100" height="9" fill={SAND_TOP} />
              </g>
            </g>
            <g clipPath="url(#hg-lower)">
              <g className="hg-bottom">
                <rect x="0" y="60" width="100" height="42" fill={SAND} />
                <rect x="0" y="60" width="100" height="9" fill={SAND_TOP} />
              </g>
            </g>
            <rect className="hg-stream" x="49" y="54" width="2.2" height="48" fill={SAND_TOP} />
            {/* The far wall of the glass, a shade darker, gives the bulbs some roundness. */}
            <path d="M70 20C86 30 84 46 66 54L66 66C84 74 86 90 70 100H100V20Z" fill="#000" fillOpacity="0.07" />
          </g>
          <path d={GLASS} fill="none" stroke={GLASS_EDGE} strokeWidth="3" strokeLinejoin="round" />
          <g className="hg-face-a">
            <Cap cy={16} />
            <Cap cy={104} />
          </g>
          <g className="hg-face-b">
            <Cap cy={16} flip />
            <Cap cy={104} flip />
          </g>
        </g>
        <g className="hg-shine">
          <ellipse cx="38" cy="32" rx="5.5" ry="4" fill="#fff" fillOpacity="0.75" transform="rotate(-28 38 32)" />
          <path d="M44 80l4 4M48 80l-4 4" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <path className="hg-swoosh" d="M22 66C10 70 6 80 14 86C20 90 34 90 44 88" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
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
    <div className="result-wait grid place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-14">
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
