import { ForgotPasswordForm } from "@/features/auth/components/password-reset-forms";
import { AuthShell } from "@/features/auth/components/auth-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="Account" title="Forgot password" description="Enter your account's email and we'll send you a link to choose a new password.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
