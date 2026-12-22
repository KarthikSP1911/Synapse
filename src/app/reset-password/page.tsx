import Link from "next/link";
import { ResetPasswordForm } from "@/features/auth/components/password-reset-forms";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { buttonVariants } from "@/components/ui/button";
import { resetTokenUsable } from "@/features/auth/server/password-reset";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password" };

/** Opened from the emailed link (`?token=`). A used, expired or unknown link says so straight away. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const usable = await resetTokenUsable(value).catch((error) => {
    // The form re-checks on submit, so an unreachable database here only costs the early warning.
    log.warn("Could not check a reset link", {}, error);
    return true;
  });

  if (!usable) {
    return (
      <AuthShell eyebrow="Account" title="Link expired" description="This reset link has expired or was already used.">
        <Link href="/forgot-password" className={buttonVariants({ size: "lg", className: "w-full" })}>
          Send a new link
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell eyebrow="Account" title="New password" description="Choose a new password. You'll be signed out everywhere and can log in with it straight away.">
      <ResetPasswordForm token={value} />
    </AuthShell>
  );
}
