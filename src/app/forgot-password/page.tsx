import { ForgotPasswordForm } from "@/features/auth/components/recovery-forms";
import { AuthShell } from "@/features/auth/components/auth-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="Account" title="Forgot password" description="Enter your email and the recovery code you saved, then choose a new password.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
