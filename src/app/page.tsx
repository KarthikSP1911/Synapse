import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cacheLife } from "next/cache";
import PracticeHub from "@/features/home/components/practice-hub";
import { getActivityDays, getSkillSummaries } from "@/features/progress/server/progress-queries";
import { dayKey } from "@/features/progress/lib/activity";
import type { StreakSource } from "@/features/progress/components/use-streak";
import { dbRun } from "@/features/rewards/server/db-run";
import { getSnapshot } from "@/features/rewards/server/wallet";
import { HOME_LAYOUT_COOKIE, parseHomeLayout } from "@/lib/app-preferences";
import { legacySkillRedirect } from "@/features/skills/lib/routes";
import { requireViewer } from "@/features/auth/server/auth";
import { log } from "@/lib/logger";
import Loading, { HubSkeleton } from "./loading";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/**
 * The hub and the old-link redirect each read request data, so each sits in its own <Suspense>: a link's prefetch then
 * carries the whole hub (the viewer and their progress are cached per session in the browser, see `getViewer`).
 */
export default function Home({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <Suspense>
        <LegacySkillRedirect searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <Hub />
      </Suspense>
    </>
  );
}

/** `/?skill=<skill>` used to pick a skill on this page. Skills have their own pages now; old links still land on the right one. */
async function LegacySkillRedirect({ searchParams }: { searchParams: SearchParams }) {
  const target = legacySkillRedirect((await searchParams).skill);
  if (target) redirect(target);
  return null;
}

async function Hub() {
  const viewer = await requireViewer();
  // The layout chosen in Settings (mirrored in a cookie), so the page is drawn in it from the first paint.
  const layout = parseHomeLayout((await cookies()).get(HOME_LAYOUT_COOKIE)?.value);

  // Progress is a nicety: if the database is unreachable the hub still works. A guest's
  // progress (and streak) is in their browser, so the hub reads it there.
  const [summaries, streak] =
    viewer.kind === "guest"
      ? [null, null]
      : await Promise.all([
          summariesFor(viewer.user.id).catch((error) => {
            log.error("Failed to load skill summaries (the home page shows without them)", error, { page: "/" });
            return null;
          }),
          // Only the new layout shows the streak.
          layout === "new"
            ? streakFor(viewer.user.id, viewer.user.timezone).then(
                (days): StreakSource => ({ ...days, timeZone: viewer.user.timezone, initialToday: dayKey(new Date(), viewer.user.timezone) }),
                (error) => {
                  log.error("Failed to load the streak (the home page shows without it)", error, { page: "/" });
                  return null;
                }
              )
            : null,
        ]);

  return (
    <div className="container py-4 sm:py-6">
      <h1 className="sr-only">Practice</h1>
      {/* The hub reads the ?tab= in the address, which needs a Suspense boundary. */}
      <Suspense fallback={<HubSkeleton />}>
        <PracticeHub summaries={summaries} initialLayout={layout} streak={streak} />
      </Suspense>
    </div>
  );
}

/**
 * The skill cards' progress, kept by the browser with the prefetched page for 5 minutes (never on the server). New
 * practice reaches the account through the sync, which then refreshes the page (SyncManager calls `router.refresh()`).
 */
async function summariesFor(userId: number) {
  "use cache: private";
  cacheLife({ stale: 300 });
  return getSkillSummaries(userId);
}

/** The days the account was active and the days a Streak Shield covered, kept like the summaries above. */
async function streakFor(userId: number, timeZone: string): Promise<{ serverDays: string[]; serverProtectedDays: string[] }> {
  "use cache: private";
  cacheLife({ stale: 300 });
  const [serverDays, serverProtectedDays] = await Promise.all([
    getActivityDays(userId, timeZone),
    // Without the wallet tables the streak still counts, only without shielded days.
    getSnapshot(dbRun, userId).then(
      (snapshot) => snapshot.uses.map((use) => use.date),
      () => [] as string[]
    ),
  ]);
  return { serverDays, serverProtectedDays };
}
