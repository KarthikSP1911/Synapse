"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { forgotPasswordAction, resetPasswordAction, type AuthFormState } from "@/features/auth/server/auth-actions";

const initial: AuthFormState = {};
const FIELD = "h-10 [@media(max-height:40rem)]:h-9";
const LINK = "rounded-sm text-link underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring";

function ErrorLine({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

/** Asks for the account's email. The answer is the same whether or not the email has an account. */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, initial);
  if (state.sent) {
    return (
      <div role="status" className="space-y-4">
        <p className="flex items-start gap-3 rounded-lg border border-success/40 bg-success-soft px-4 py-3 text-sm">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span>
            If <strong className="break-all">{state.email}</strong> has a Synapse account, a link to reset its password is on its way. It works for one hour.
          </span>
        </p>
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/login" className={LINK}>
            Back to log in
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4 [@media(max-height:40rem)]:gap-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.email} className={FIELD} />
      </div>
      <ErrorLine message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className={LINK}>
          Log in
        </Link>
      </p>
    </form>
  );
}

/** The page an emailed link opens: a new password, typed twice. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  return (
    <form action={action} className="grid gap-4 [@media(max-height:40rem)]:gap-3" noValidate>
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="password">New password</Label>
          <span className="text-xs text-muted-foreground">At least 8 characters</span>
        </div>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className={FIELD} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Confirm new password</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={FIELD} />
      </div>
      <ErrorLine message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
