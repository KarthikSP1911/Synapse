import { formatOver, formatRemaining } from "@/features/timer/lib/duration";
import type { TimerView } from "@/features/timer/lib/types";

/**
 * The faces of the floating timer. They only draw; the widget decides which one shows.
 * The stopwatch is flat and uses the app's own palette (dark body, yellow outline and crown), drawn in fixed colours so it
 * reads the same in light and dark mode. The countdown is set in the display font on the dark dial.
 */

const ACCENT = "#FFD60A";
const BODY = "#262626";
const DIAL = "#1a1a1a";
const TICK = "#6b6b6b";
const DIGITS = "#fafafa";
/** The dial's amber for the overrun. */
const DIGITS_OVER = "#ff9f1c";

/** The dial's centre as a share of the icon's width and height. */
const DIAL_CENTRE_X = 50;
const DIAL_CENTRE_Y = 56.6;
/** The dial's diameter as a share of the icon's width. */
const DIAL_SHARE = 0.656;

const AT = [0, 45, 90, 135, 180, 225, 270, 315];

/** A flat stopwatch icon. `analog` draws the dial's tick marks and hand; without it the dial is left clear for digits. */
function StopwatchIcon({ analog }: { analog: boolean }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden className="absolute inset-0 size-full drop-shadow-[0_4px_10px_rgb(0_0_0/0.45)]">
      {/* The two side buttons */}
      <g fill={ACCENT}>
        <rect x="62" y="74" width="92" height="44" rx="14" transform="rotate(-38 108 96)" />
        <rect x="358" y="74" width="92" height="44" rx="14" transform="rotate(38 404 96)" />
      </g>

      {/* The crown */}
      <rect x="230" y="40" width="52" height="56" fill={ACCENT} />
      <rect x="192" y="8" width="128" height="46" rx="14" fill={ACCENT} />

      {/* The body and the dial */}
      <circle cx="256" cy="290" r="206" fill={BODY} stroke={ACCENT} strokeWidth="26" />
      <circle cx="256" cy="290" r="168" fill={DIAL} />

      {analog && (
        <>
          {AT.map((deg) => (
            <line key={deg} x1="256" y1="148" x2="256" y2="172" transform={`rotate(${deg} 256 290)`} stroke={TICK} strokeWidth="14" strokeLinecap="round" />
          ))}
          <line x1="256" y1="290" x2="256" y2="190" stroke={ACCENT} strokeWidth="18" strokeLinecap="round" transform="rotate(50 256 290)" />
          <circle cx="256" cy="290" r="20" fill={ACCENT} />
        </>
      )}
    </svg>
  );
}

/** Idle: the whole stopwatch, still, with no numbers. */
export function IdleFace() {
  return (
    <span className="st-face">
      <StopwatchIcon analog />
    </span>
  );
}

/** Front: the stopwatch with the digital countdown centred on its dial, or "+1:20" and "over" once past zero. */
export function FrontFace({ view, size }: { view: TimerView; size: number }) {
  const over = view.phase !== "running";
  const text = over ? formatOver(view.overMs).replace(" over", "") : formatRemaining(view.remainingMs);
  // The digits are fitted to the dial: the display font is narrow (about 0.42 em per character), kept inside 84% of the dial's width.
  const fontSize = Math.min(size * 0.4, (0.84 * DIAL_SHARE * size) / (0.42 * text.length));
  return (
    <span className="st-face">
      <StopwatchIcon analog={false} />
      {size >= 36 && (
        <span
          aria-hidden
          className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center font-display leading-none tabular-nums"
          style={{ left: `${DIAL_CENTRE_X}%`, top: `${DIAL_CENTRE_Y}%`, fontSize, color: over ? DIGITS_OVER : DIGITS }}
        >
          {text}
          {over && size >= 56 && (
            <span className="mt-[2px] font-label font-bold uppercase tracking-wide" style={{ fontSize: size * 0.1 }}>
              over
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/** Back: the same stopwatch showing its still, analog dial, with no numbers and no motion. A focus view. */
export function BackFace() {
  return (
    <span className="st-face st-face-back">
      <StopwatchIcon analog />
    </span>
  );
}
