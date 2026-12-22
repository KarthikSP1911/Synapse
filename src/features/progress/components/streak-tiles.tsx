"use client";

import { CalendarDays, Flame, Trophy } from "lucide-react";
import { StatTile } from "@/components/layout/page-header";
import { useStreak } from "@/features/progress/components/use-streak";
import { cn } from "@/lib/utils";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The activity streak tiles of the profile: current streak, longest streak and active days. They sit in the page's
 * stat grid, so this renders three tiles side by side with the others.
 *
 * A signed-in user passes the days the account knows (`serverDays`, in their time zone `timeZone`); the tiles show
 * those straight away and then add what this device holds that the server may not have yet (days played offline).
 * The page may also be an old cached copy, so "today" is worked out here, in the same zone, not taken from the server.
 * A guest passes neither: their days live in this browser and appear once it has read them.
 *
 * Days a Streak Shield protected (`serverProtectedDays` from the account, plus those in this device's wallet) keep a streak alive
 * but are not activity, so they are not counted as active days.
 */
export function StreakTiles({
  serverDays,
  serverProtectedDays,
  timeZone,
  initialToday,
}: {
  serverDays?: readonly string[];
  serverProtectedDays?: readonly string[];
  timeZone?: string;
  initialToday?: string;
}) {
  const { summary, current, shieldedYesterday } = useStreak({ serverDays, serverProtectedDays, timeZone, initialToday });

  return (
    <>
      <StatTile
        label="Current streak"
        value={summary ? plural(current, "day") : "—"}
        tone={current > 0 ? "success" : undefined}
        icon={<Flame className={cn("size-5", current > 0 ? "text-warning" : "text-muted-foreground")} aria-hidden />}
        hint={
          !summary
            ? undefined
            : summary.todayDone
              ? "extended today"
              : current > 0
                ? shieldedYesterday
                  ? "a Streak Shield covered yesterday"
                  : "keep it going today"
                : "finish an activity to start one"
        }
      />
      <StatTile
        label="Longest streak"
        value={summary ? plural(summary.longest, "day") : "—"}
        icon={<Trophy className="size-5 text-muted-foreground" aria-hidden />}
        hint={!summary ? undefined : summary.longest === 0 ? "your best run will show here" : current === summary.longest ? "your best so far" : "your best run"}
      />
      <StatTile label="Active days" value={summary ? summary.activeLastYear : "—"} icon={<CalendarDays className="size-5 text-muted-foreground" aria-hidden />} hint="in the last year" />
    </>
  );
}
