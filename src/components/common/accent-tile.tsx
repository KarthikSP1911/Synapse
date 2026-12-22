import type { CSSProperties } from "react";
import { Bomb, Brain, CircleDot, Crown, Grid3x3, LayoutGrid, LayoutTemplate, ListChecks, Rotate3d, Route, Square, Swords, Timer, Zap, type LucideIcon } from "lucide-react";
import { NBackIcon } from "@/components/common/nback-icon";
import { SKILL_ICONS } from "@/components/common/skill-icon";
import { cn } from "@/lib/utils";
import { ACCENT, type AccentId } from "@/lib/accent";

/** Symbols for everything that gets a tile. */
const ICONS: Record<AccentId, LucideIcon> = {
  ...SKILL_ICONS,
  mindsprint: Zap,
  recall: Brain,
  sudoku: Grid3x3,
  game2048: LayoutGrid,
  queens: Crown,
  zip: Route,
  patches: LayoutTemplate,
  nback: NBackIcon,
  minesweeper: Bomb,
  gomoku: CircleDot,
  dotsboxes: Square,
  sprintduel: Timer,
  abilityduel: Swords,
  wordrecall: ListChecks,
  mentalrotation: Rotate3d,
};

/** Puts an item's accent on an element, so `AccentTile` and `.accent-label` inside it can read `--accent`. */
export const accentStyle = (id: AccentId): CSSProperties => ({ "--accent": ACCENT[id] }) as CSSProperties;

/**
 * The rounded-square icon used on hub cards and page headers. Its three states live in `globals.css` (`.accent-tile`):
 *
 * - inactive: dark tile, accent-coloured symbol, no outline;
 * - hover: the same as active, but only while an ancestor marked `data-accent-host` is hovered or keyboard-focused
 *   (hover is ignored on touch screens);
 * - active (`active`): accent-filled tile, near-black symbol and one thin outline.
 */
export function AccentTile({ id, active = false, className }: { id: AccentId; active?: boolean; className?: string }) {
  const Icon = ICONS[id];
  return (
    <span className={cn("accent-tile", className)} data-active={active} style={accentStyle(id)}>
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}
