import { Suspense } from "react";
import { redirect } from "next/navigation";
import { cacheLife } from "next/cache";
import PracticeHub from "@/features/home/components/practice-hub";
import { getSkillSummaries } from "@/features/progress/server/progress-queries";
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

  // Progress is a nicety: if the database is unreachable the hub still works. A guest's
  // progress is in their browser, so the hub reads it there.
  const summaries =
    viewer.kind === "guest"
      ? null
      : await summariesFor(viewer.user.id).catch((error) => {
          log.error("Failed to load skill summaries (the home page shows without them)", error, { page: "/" });
          return null;
        });

  return (
    <div className="container py-4 sm:py-6">
      <h1 className="sr-only">Practice</h1>
      {/* The hub reads the ?tab= in the address, which needs a Suspense boundary. */}
      <Suspense fallback={<HubSkeleton />}>
        <PracticeHub summaries={summaries} />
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
