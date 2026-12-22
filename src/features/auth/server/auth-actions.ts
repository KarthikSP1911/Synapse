"use server";

import { redirect } from "next/navigation";
import { endSession, getCurrentUser, normalizeEmail, passwordProblem, registerUser, safeNextPath, startSession, verifyLogin } from "@/features/auth/server/auth";
import { log } from "@/lib/logger";
import { normalizeUsername, usernameProblem } from "@/features/profile/lib/profile";
import { createRecoveryCode, resetWithRecoveryCode } from "@/features/auth/server/recovery";

export interface AuthFormState {
  error?: string;
  /** Echoed back so a failed submit does not clear the email field. */
  email?: string;
  /** Same for the username on the sign-up form. */
  username?: string;
  /** After a password reset, or when a signed-in user makes one: the new recovery code, shown this once. */
  recoveryCode?: string;
}

/**
 * A failure inside an action that is not the person's mistake (the database could not be reached, a cookie could not
 * be set). It is logged with a reference and shown on the form with that reference, instead of throwing to the error
 * page, so they can try again straight away and, if it keeps happening, quote the reference. Never wrap `redirect()`
 * in this: it works by throwing.
 */
function failed(action: "login" | "signup" | "password reset", error: unknown, email: string, username?: string): AuthFormState {
  const reference = log.error(`The ${action} action failed`, error, { action });
  return { error: `We couldn't reach the server just now. Please try again in a moment. (Reference ${reference})`, email, username };
}

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

export async function loginAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(text(form, "email"));
  const password = text(form, "password");
  const typed = text(form, "email");
  if (!email || !password || password.length > 128) return { error: "Enter your email and password.", email: typed };

  let userId: number;
  try {
    const result = await verifyLogin(email, password, text(form, "timezone"));
    if (!result.ok) {
      log.warn("Login refused", { reason: result.error });
      return { error: result.error, email: typed };
    }
    userId = result.userId;
    await startSession(userId, form.get("remember") === "on");
  } catch (error) {
    return failed("login", error, typed);
  }
  log.info("Signed in", { userId });
  redirect(safeNextPath(text(form, "next")));
}

export async function signupAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const typed = text(form, "email");
  const typedUsername = text(form, "username");
  const email = normalizeEmail(typed);
  const username = normalizeUsername(typedUsername);
  const password = text(form, "password");
  if (!email) return { error: "Enter a valid email address.", email: typed, username: typedUsername };
  if (!username) return { error: usernameProblem(typedUsername) ?? "Choose a different username.", email: typed, username: typedUsername };
  const problem = passwordProblem(password);
  if (problem) return { error: problem, email: typed, username: typedUsername };
  if (password !== text(form, "confirm")) return { error: "The two passwords do not match.", email: typed, username: typedUsername };

  let userId: number;
  try {
    const result = await registerUser(email, password, text(form, "timezone"), username);
    if (!result.ok) {
      log.warn("Sign-up refused", { reason: result.error });
      return { error: result.error, email: typed, username: typedUsername };
    }
    userId = result.userId;
    await startSession(userId, form.get("remember") === "on");
  } catch (error) {
    return failed("signup", error, typed, typedUsername);
  }
  log.info("Account created", { userId });
  // New accounts first save a recovery code (the only way back in if the password is forgotten), then set up their profile.
  redirect("/profile/recovery?welcome=1");
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}

/**
 * "Forgot password", without email: the account's email and recovery code set a new password. A wrong pair gets one
 * answer whichever part was wrong. On success the new recovery code is returned to show, since the old one is used up.
 */
export async function forgotPasswordAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const typed = text(form, "email");
  const email = normalizeEmail(typed);
  if (!email) return { error: "Enter a valid email address.", email: typed };
  if (!text(form, "code").trim()) return { error: "Enter your recovery code.", email: typed };
  const password = text(form, "password");
  const problem = passwordProblem(password);
  if (problem) return { error: problem, email: typed };
  if (password !== text(form, "confirm")) return { error: "The two passwords do not match.", email: typed };
  let result: Awaited<ReturnType<typeof resetWithRecoveryCode>>;
  try {
    result = await resetWithRecoveryCode(email, text(form, "code"), password);
  } catch (error) {
    return failed("password reset", error, typed);
  }
  if (!result) {
    log.warn("Password reset refused: email and recovery code do not match");
    return { error: "That email and recovery code don't match. Check the code, or create a new account.", email: typed };
  }
  return { email: typed, recoveryCode: result.code };
}

/** Makes (or replaces) the signed-in user's recovery code and returns it to show once. */
export async function createRecoveryCodeAction(): Promise<AuthFormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  try {
    return { recoveryCode: await createRecoveryCode(user.id) };
  } catch (error) {
    const reference = log.error("Could not create a recovery code", error, { userId: user.id });
    return { error: `We couldn't reach the server just now. Please try again in a moment. (Reference ${reference})` };
  }
}
