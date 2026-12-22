"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createRecoveryCodeAction, forgotPasswordAction, type AuthFormState } from "@/features/auth/server/auth-actions";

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

/** A recovery code shown once, with a copy button and the reminder to keep it somewhere safe. */
export function RecoveryCodeCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // No clipboard (an insecure page, or refused): the code is on screen to write down.
    }
  };
  return (
    <div className="space-y-3 rounded-xl border border-brand/40 bg-card p-4">
      <p className="flex items-center gap-2 font-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <KeyRound className="size-4 text-brand" aria-hidden /> Your recovery code
      </p>
      <p className="select-all break-all text-center font-mono text-xl font-semibold tracking-wider" aria-label={`Recovery code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <Button type="button" variant="outline" className="w-full" onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy code"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Save it in a password manager or write it down. It is shown only now, and it is the only way to reset your password if you forget it. Each code works once.
      </p>
    </div>
  );
}

/** "Forgot password": the email, the recovery code and a new password. On success the next recovery code is shown. */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, initial);
  if (state.recoveryCode) {
    return (
      <div role="status" className="space-y-4">
        <p className="text-sm">Your password was changed and you were signed out everywhere. Your old recovery code is used up; here is the new one.</p>
        <RecoveryCodeCard code={state.recoveryCode} />
        <Link href="/login" className={buttonVariants({ size: "lg", className: "w-full" })}>
          Log in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4 [@media(max-height:40rem)]:gap-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.email} className={FIELD} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="code">Recovery code</Label>
        <Input
          id="code"
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
          required
          className={`${FIELD} font-mono uppercase tracking-wider`}
        />
      </div>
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
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className={LINK}>
          Log in
        </Link>
      </p>
    </form>
  );
}

/** For a signed-in user: makes a recovery code, or replaces the current one (which then stops working). */
export function RecoveryCodePanel({ hasCode, continueHref }: { hasCode: boolean; continueHref?: string }) {
  const [state, action, pending] = useActionState(createRecoveryCodeAction, initial);
  return (
    <div className="space-y-4">
      {state.recoveryCode ? (
        <RecoveryCodeCard code={state.recoveryCode} />
      ) : (
        <form action={action} className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {hasCode
              ? "You already have a recovery code. Making a new one replaces it: the old code stops working."
              : "You don't have a recovery code yet. Without one, a forgotten password cannot be reset."}
          </p>
          <ErrorLine message={state.error} />
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            <KeyRound /> {pending ? "Creating…" : hasCode ? "Replace my recovery code" : "Create my recovery code"}
          </Button>
        </form>
      )}
      {continueHref && (
        <Link href={continueHref} className={buttonVariants({ variant: state.recoveryCode ? "default" : "ghost", size: "lg", className: "w-full" })}>
          {state.recoveryCode ? "I saved it, continue" : "Skip for now"}
        </Link>
      )}
    </div>
  );
}
