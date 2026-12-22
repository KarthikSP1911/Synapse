/**
 * Recovery codes: what resets a forgotten password, in place of an emailed link. A code is 20 characters from an
 * alphabet without look-alikes (no 0/O, 1/I/L, 5/S, 2/Z...), shown in four groups of five: about 95 bits of randomness, far
 * too many to guess. It is typed back loosely: case, spaces and dashes do not matter.
 */
export const RECOVERY_ALPHABET = "346789ABCDEFGHJKMNPQRTUVWXY";
const LENGTH = 20;
const GROUP = 5;

/** A new code from `randomBytes` (pass `crypto.randomBytes` or a fixed source in tests). Rejection sampling keeps every letter equally likely. */
export function generateRecoveryCode(randomBytes: (size: number) => Uint8Array): string {
  const limit = 256 - (256 % RECOVERY_ALPHABET.length);
  let code = "";
  while (code.length < LENGTH) {
    for (const byte of randomBytes(LENGTH * 2)) {
      if (byte < limit && code.length < LENGTH) code += RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length];
    }
  }
  return formatRecoveryCode(code);
}

/** "ABCDE-FGHJK-MNPQR-TUVWX". */
export const formatRecoveryCode = (code: string): string => (code.match(new RegExp(`.{1,${GROUP}}`, "g")) ?? []).join("-");

/** The code as typed, reduced to its letters (upper case, no spaces or dashes), or null if it cannot be a code. */
export function normalizeRecoveryCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.toUpperCase().replace(/[\s-]/g, "");
  return code.length === LENGTH && [...code].every((c) => RECOVERY_ALPHABET.includes(c)) ? code : null;
}
