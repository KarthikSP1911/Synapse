import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, users } from "@/db/schema";
import { hashPassword } from "@/features/auth/lib/password";
import { generateRecoveryCode, normalizeRecoveryCode } from "@/features/auth/lib/recovery-code";
import { log } from "@/lib/logger";

/** Codes carry ~95 random bits, so a fast hash is enough (a slow one guards low-entropy passwords, not this). */
const hashCode = (normalized: string) => createHash("sha256").update(normalized).digest("hex");
const DECOY = hashCode("not-a-code");

const sameHash = (a: string, b: string) => timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));

const newCode = () => {
  const code = generateRecoveryCode(randomBytes);
  return { code, hash: hashCode(normalizeRecoveryCode(code)!) };
};

/** Makes a new recovery code for a signed-in user, replacing any earlier one. The code is returned once and only its hash is kept. */
export async function createRecoveryCode(userId: number): Promise<string> {
  const { code, hash } = newCode();
  await db.update(users).set({ recoveryCodeHash: hash }).where(eq(users.id, userId));
  log.info("Recovery code created", { userId });
  return code;
}

/**
 * "Forgot password": the email and its recovery code set a new password. The code is used up and a new one is returned
 * to show, and every session of the account ends. Null when the email and code do not match, with no hint of which was wrong.
 */
export async function resetWithRecoveryCode(email: string, typedCode: unknown, password: string): Promise<{ userId: number; code: string } | null> {
  const normalized = normalizeRecoveryCode(typedCode);
  const [user] = await db.select({ id: users.id, recoveryCodeHash: users.recoveryCodeHash }).from(users).where(eq(users.email, email)).limit(1);
  // Compared against a decoy when there is no account or no code, so the work done is the same either way.
  const stored = user?.recoveryCodeHash ?? DECOY;
  const matches = sameHash(normalized ? hashCode(normalized) : DECOY, stored) && !!normalized && !!user?.recoveryCodeHash;
  if (!user || !matches) return null;

  const next = newCode();
  const passwordHash = await hashPassword(password);
  // One batch is one transaction: the password, the replaced code and the ended sessions change together.
  await db.batch([
    db.update(users).set({ passwordHash, recoveryCodeHash: next.hash }).where(eq(users.id, user.id)),
    db.delete(authSessions).where(eq(authSessions.userId, user.id)),
  ]);
  log.info("Password reset with a recovery code", { userId: user.id });
  return { userId: user.id, code: next.code };
}
