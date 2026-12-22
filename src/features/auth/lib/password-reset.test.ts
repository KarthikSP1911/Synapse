import { test } from "node:test";
import assert from "node:assert/strict";
import { RESET_EMAIL_GAP_MS, RESET_LINK_TTL_MS, canSendResetEmail, looksLikeResetToken, resetLink, resetLinkUsable } from "./password-reset";

const now = new Date("2026-12-22T10:00:00Z");

test("a reset link works once, and only before it expires", () => {
  assert.equal(resetLinkUsable({ expiresAt: new Date(now.getTime() + RESET_LINK_TTL_MS), usedAt: null }, now), true);
  assert.equal(resetLinkUsable({ expiresAt: new Date(now.getTime() - 1), usedAt: null }, now), false);
  assert.equal(resetLinkUsable({ expiresAt: new Date(now.getTime() + 1000), usedAt: now }, now), false);
});

test("reset emails are spaced at least a minute apart", () => {
  assert.equal(canSendResetEmail(null, now), true);
  assert.equal(canSendResetEmail(new Date(now.getTime() - RESET_EMAIL_GAP_MS + 1), now), false);
  assert.equal(canSendResetEmail(new Date(now.getTime() - RESET_EMAIL_GAP_MS), now), true);
});

test("only well-formed tokens are looked up, and links point at the reset page", () => {
  const token = "a".repeat(43);
  assert.equal(looksLikeResetToken(token), true);
  assert.equal(looksLikeResetToken("short"), false);
  assert.equal(looksLikeResetToken(`${"a".repeat(42)}'`), false);
  assert.equal(resetLink("https://example.com/", token), `https://example.com/reset-password?token=${token}`);
});
