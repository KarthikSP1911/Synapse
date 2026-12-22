import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { RECOVERY_ALPHABET, formatRecoveryCode, generateRecoveryCode, normalizeRecoveryCode } from "./recovery-code";

test("a recovery code is four groups of five letters from the readable alphabet", () => {
  const code = generateRecoveryCode(randomBytes);
  assert.match(code, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/);
  assert.ok([...code.replace(/-/g, "")].every((c) => RECOVERY_ALPHABET.includes(c)));
  assert.notEqual(generateRecoveryCode(randomBytes), code);
});

test("bytes that would bias the letters are skipped", () => {
  // 243 and up are rejected (27 letters fit 9 times into 243); 0 maps to the first letter.
  let calls = 0;
  const source = (size: number) => new Uint8Array(size).fill(calls++ === 0 ? 255 : 0);
  assert.equal(generateRecoveryCode(source), formatRecoveryCode(RECOVERY_ALPHABET[0].repeat(20)));
});

test("a typed code is accepted whatever its case, spaces and dashes", () => {
  const code = generateRecoveryCode(randomBytes);
  const bare = code.replace(/-/g, "");
  assert.equal(normalizeRecoveryCode(code.toLowerCase()), bare);
  assert.equal(normalizeRecoveryCode(` ${bare.slice(0, 10)} ${bare.slice(10)} `), bare);
  assert.equal(normalizeRecoveryCode("too-short"), null);
  assert.equal(normalizeRecoveryCode("O".repeat(20)), null);
});
