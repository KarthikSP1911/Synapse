import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { Page, PageHeader } from "@/components/layout/page-header";
import { requireViewer } from "@/features/auth/server/auth";
import { RecoveryCodePanel } from "@/features/auth/components/recovery-forms";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recovery code" };

/** Make or replace the recovery code. Right after sign-up (`?welcome=1`) it is the first step, before the profile. */
export default async function RecoveryCodePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const viewer = await requireViewer();
  // A guest has no account, so no password to recover.
  if (viewer.kind === "guest") redirect("/signup");
  const welcome = (await searchParams).welcome === "1";
  // Not knowing whether a code exists only changes the wording; creating one reports its own errors.
  const [row] = await db
    .select({ hash: users.recoveryCodeHash })
    .from(users)
    .where(eq(users.id, viewer.user.id))
    .limit(1)
    .catch((error) => {
      log.warn("Could not read whether the user has a recovery code", { userId: viewer.user.id }, error);
      return [];
    });

  return (
    <Page narrow>
      <PageHeader
        eyebrow={welcome ? "Welcome to Synapse" : "Account"}
        title={welcome ? "Save a recovery code" : "Recovery code"}
        description="If you forget your password, your email and this code let you choose a new one. No email is sent."
        back={welcome ? undefined : { href: "/settings", label: "Back to settings" }}
      />
      <div className="max-w-md">
        <RecoveryCodePanel hasCode={!!row?.hash} continueHref={welcome ? "/profile/edit?welcome=1" : undefined} />
      </div>
    </Page>
  );
}
