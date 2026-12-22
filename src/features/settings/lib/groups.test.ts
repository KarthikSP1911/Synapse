import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_SETTINGS, type Settings } from "@/features/settings/lib/settings";
import { SETTINGS_GROUPS, SETTINGS_GROUP_PATHS, settingsGroup, withGroupValues } from "@/features/settings/lib/groups";

test("every saved practice setting belongs to exactly one settings group", () => {
  const owned = SETTINGS_GROUPS.flatMap((group) => [...group.keys]);
  assert.deepEqual([...owned].sort(), Object.keys(DEFAULT_SETTINGS).sort());
  assert.equal(new Set(owned).size, owned.length);
});

test("resetting a group puts back only that group's settings", () => {
  const changed: Settings = { ...DEFAULT_SETTINGS, weakFocusPercent: 0, questionTimeLimit: 30, allowHints: false };
  const reset = withGroupValues(changed, DEFAULT_SETTINGS, settingsGroup("practice-screen")!);
  assert.equal(reset.questionTimeLimit, DEFAULT_SETTINGS.questionTimeLimit);
  assert.equal(reset.allowHints, DEFAULT_SETTINGS.allowHints);
  assert.equal(reset.weakFocusPercent, 0);
});

test("the service worker keeps an offline copy of every settings page", () => {
  const worker = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  for (const path of SETTINGS_GROUP_PATHS) assert.ok(worker.includes(`"${path}"`), `sw.js is missing ${path}`);
});
