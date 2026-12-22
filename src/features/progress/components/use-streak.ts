"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { addDays, dayKey } from "@/features/progress/lib/activity";
import { guestActivityDays, localActivityDays } from "@/features/progress/lib/local-activity";
import { browserTimeZone, summarizeStreaks, type StreakSummary } from "@/features/progress/lib/streak";
import { useWallet } from "@/features/rewards/components/use-wallet";

export interface StreakSource {
  /** The days the account knows, in `timeZone`. Leave out for a guest, whose days live in this browser. */
  serverDays?: readonly string[];
  /** Days a Streak Shield protected, as the account knows them. */
  serverProtectedDays?: readonly string[];
  /** The account's time zone; a guest's days use the browser's. */
  timeZone?: string;
  /** Today in `timeZone` when the page was made, so the first render has the streak at once. */
  initialToday?: string;
}

export interface StreakView {
  /** Null until anything is known. */
  summary: StreakSummary | null;
  current: number;
  /** A Streak Shield kept yesterday in the streak. */
  shieldedYesterday: boolean;
}

/**
 * The activity streak, as the profile and the home screen show it. A signed-in user's days come from the account and
 * are completed with what this device holds that the server may not have yet (days played offline); a guest's are this
 * browser's. Days a shield protected keep a streak alive without counting as activity. "Today" is worked out here, in
 * the same zone, so an old cached page still counts the right day; it is read again when the tab is shown, so a streak
 * notices that midnight passed.
 */
export function useStreak({ serverDays, serverProtectedDays, timeZone, initialToday }: StreakSource): StreakView {
  const store = useLocalStore();
  const { wallet } = useWallet();
  const [local, setLocal] = useState<{ days: readonly string[]; today: string } | null>(null);

  const refresh = useCallback(() => {
    if (!store) return;
    const zone = timeZone ?? browserTimeZone();
    setLocal({ days: timeZone ? [...localActivityDays(store, timeZone)] : guestActivityDays(store), today: dayKey(new Date(), zone) });
  }, [store, timeZone]);

  // After mount, so the first render matches the server's; and again when the tab is shown.
  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const today = local?.today ?? initialToday;
  const known = today !== undefined && (serverDays !== undefined || local !== null);
  const protectedDays = [...(serverProtectedDays ?? []), ...wallet.uses.map((u) => u.date)];
  const summary = known ? summarizeStreaks([...(serverDays ?? []), ...(local?.days ?? [])], today, protectedDays) : null;
  return { summary, current: summary?.current ?? 0, shieldedYesterday: known && protectedDays.includes(addDays(today, -1)) };
}
