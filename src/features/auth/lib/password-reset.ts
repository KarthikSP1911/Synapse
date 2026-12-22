/** Rules for "forgot password" links, kept free of the database so they can be tested on their own. */

/** A link works for an hour after it is sent. */
export const RESET_LINK_TTL_MS = 60 * 60 * 1000;
/** At most one email a minute per account, so the form cannot be used to flood someone's inbox. */
export const RESET_EMAIL_GAP_MS = 60 * 1000;

export const resetLinkUsable = (link: { expiresAt: Date; usedAt: Date | null }, now: Date): boolean => link.usedAt === null && link.expiresAt > now;

export const canSendResetEmail = (lastSentAt: Date | null, now: Date): boolean => lastSentAt === null || now.getTime() - lastSentAt.getTime() >= RESET_EMAIL_GAP_MS;

/** The page the emailed link opens. The token travels in the query string and is only ever stored hashed. */
export const resetLink = (origin: string, token: string): string => `${origin.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(token)}`;

/** Tokens are 32 random bytes in base64url: 43 characters. Anything else is not one of ours. */
export const looksLikeResetToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
