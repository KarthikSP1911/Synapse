import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, passwordResets, users } from "@/db/schema";
import { hashPassword } from "@/features/auth/lib/password";
import { RESET_LINK_TTL_MS, canSendResetEmail, looksLikeResetToken, resetLink, resetLinkUsable } from "@/features/auth/lib/password-reset";
import { sendMail } from "@/features/auth/server/mailer";
import { log } from "@/lib/logger";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Where emailed links point. A fixed address is preferred (`APP_URL`, or Vercel's production domain), because the
 * request's own Host header can be forged to make the email carry someone else's address. Only without either (local
 * development) is the request's host used.
 */
export async function appOrigin(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Emails a reset link to the account with this email, if there is one. It is meant to run after the response has
 * been sent (`after()`), so the answer on screen is the same, and as quick, whether or not the email has an account.
 */
export async function sendPasswordReset(email: string, origin: string): Promise<void> {
  const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email)).limit(1);
  if (!user) return;

  const now = new Date();
  const [latest] = await db
    .select({ createdAt: passwordResets.createdAt })
    .from(passwordResets)
    .where(eq(passwordResets.userId, user.id))
    .orderBy(desc(passwordResets.createdAt))
    .limit(1);
  if (!canSendResetEmail(latest?.createdAt ?? null, now)) {
    log.info("Password reset email skipped: one was sent a moment ago", { userId: user.id });
    return;
  }

  const token = randomBytes(32).toString("base64url");
  // A new link replaces the earlier unused ones.
  await db.delete(passwordResets).where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));
  await db.insert(passwordResets).values({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(now.getTime() + RESET_LINK_TTL_MS) });

  const link = resetLink(origin, token);
  try {
    await sendMail({
      to: user.email,
      subject: "Reset your Synapse password",
      text: `Someone asked to reset the password of your Synapse account.\n\nChoose a new password here (the link works for one hour, once):\n${link}\n\nIf it wasn't you, ignore this email; your password stays as it is.`,
      html: `<p>Someone asked to reset the password of your Synapse account.</p><p><a href="${link}">Choose a new password</a>. The link works for one hour, once.</p><p>If it wasn't you, ignore this email; your password stays as it is.</p>`,
    });
    log.info("Password reset email sent", { userId: user.id });
  } catch (error) {
    // An unsent link is useless; remove it so the person can ask again straight away.
    await db.delete(passwordResets).where(eq(passwordResets.tokenHash, hashToken(token)));
    throw error;
  }
}

/** Whether a link can still be used; the reset page checks this to say so before anyone types a new password. */
export async function resetTokenUsable(token: unknown): Promise<boolean> {
  if (!looksLikeResetToken(token)) return false;
  const [link] = await db.select({ expiresAt: passwordResets.expiresAt, usedAt: passwordResets.usedAt }).from(passwordResets).where(eq(passwordResets.tokenHash, hashToken(token))).limit(1);
  return !!link && resetLinkUsable(link, new Date());
}

/**
 * Sets a new password through a reset link. The link is used up, and every signed-in session of the account ends
 * (a reset usually means the old password can no longer be trusted). Returns false for an unknown, used or expired link.
 */
export async function resetPassword(token: unknown, password: string): Promise<boolean> {
  if (!looksLikeResetToken(token)) return false;
  const tokenHash = hashToken(token);
  const [link] = await db.select().from(passwordResets).where(eq(passwordResets.tokenHash, tokenHash)).limit(1);
  const now = new Date();
  if (!link || !resetLinkUsable(link, now)) return false;

  const passwordHash = await hashPassword(password);
  // One batch is one transaction: the password, the used-up link and the ended sessions change together.
  await db.batch([
    db.update(users).set({ passwordHash }).where(eq(users.id, link.userId)),
    db.update(passwordResets).set({ usedAt: now }).where(and(eq(passwordResets.tokenHash, tokenHash), isNull(passwordResets.usedAt))),
    db.delete(authSessions).where(eq(authSessions.userId, link.userId)),
  ]);
  log.info("Password reset", { userId: link.userId });
  return true;
}
