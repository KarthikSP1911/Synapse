import { Suspense } from "react";
import { redirect } from "next/navigation";
import PracticeHub from "@/features/home/components/practice-hub";
import { getSkillSummaries } from "@/features/progress/server/progress-queries";
import { legacySkillRedirect } from "@/features/skills/lib/routes";
import { requireViewer } from "@/features/auth/server/auth";
import { log } from "@/lib/logger";

// The skill cards show live progress, so the page is rendered per request.
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  // `/?skill=<skill>` used to pick a skill on this page. Skills have their own pages now; old links still land on the right one.
  const target = legacySkillRedirect((await searchParams).skill);
  if (target) redirect(target);

  const viewer = await requireViewer();

  // Progress is a nicety: if the database is unreachable the hub still works. A guest's
  // progress is in their browser, so the hub reads it there.
  const summaries =
    viewer.kind === "guest"
      ? null
      : await getSkillSummaries(viewer.user.id).catch((error) => {
          log.error("Failed to load skill summaries (the home page shows without them)", error, { page: "/" });
          return null;
        });

  return (
    <div className="container py-4 sm:py-6">
      <h1 className="sr-only">Practice</h1>
      {/* The hub reads the ?tab= in the address, which needs a Suspense boundary. */}
      <Suspense>
        <PracticeHub summaries={summaries} />
      </Suspense>
    </div>
  );
}
