"use client";

import type { ReactNode } from "react";
import { ArrowRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PresetRow, SettingsStatus, SetupLayout, type PresetOption } from "@/components/setup/setup-layout";

/** One row of choices on the setup screen, such as the level or the colour. */
export interface SetupGroup {
  label: string;
  options: readonly PresetOption<string>[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * The setup screen of the strategy games (Minesweeper, Gomoku, Dots and Boxes): choose the options, read the rules behind
 * the "?", then start. The game itself only appears after Start, as in the other games.
 * With `onResume` (a game was saved), the Start button becomes Resume beside New game, in the same space, so the saved
 * game turning up after the page has loaded moves nothing.
 */
export function StrategySetup({
  groups,
  summary,
  rules,
  startLabel,
  changed,
  onReset,
  onStart,
  onResume,
}: {
  groups: SetupGroup[];
  summary: ReactNode;
  rules: ReactNode;
  startLabel: string;
  /** The choices differ from the defaults. */
  changed: boolean;
  onReset: () => void;
  onStart: () => void;
  /** Continues the saved game; given only while there is one. */
  onResume?: () => void;
}) {
  const start = (size: "lg" | "xl", className: string) =>
    onResume ? (
      <div className={`grid grid-cols-2 gap-2 ${className}`}>
        <Button size={size} onClick={onResume}>
          <Play /> Resume
        </Button>
        <Button size={size} variant="outline" onClick={onStart}>
          New game
        </Button>
      </div>
    ) : (
      <Button size={size} className={className} onClick={onStart}>
        {startLabel} <ArrowRight />
      </Button>
    );
  return (
    <SetupLayout
      status={<SettingsStatus changed={changed} onReset={onReset} />}
      quick={
        <div className="space-y-5">
          {groups.map((g) => (
            <PresetRow key={g.label} label={g.label} options={g.options} value={g.value} onChange={g.onChange} />
          ))}
        </div>
      }
      summary={summary}
      help={rules}
      helpLabel="how to play"
      action={start("xl", "w-full")}
      mobileAction={start("lg", "w-full")}
    />
  );
}
