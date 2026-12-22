import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OFFLINE_ROUTES } from "@/features/offline/lib/sw-client";

test("the service worker keeps a copy of every screen the app asks it to download", () => {
  // The worker stores only the pages in its own list (PAGE_PATHS); a page the app warms but the worker leaves out fails offline.
  const worker = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  const missing = OFFLINE_ROUTES.filter((path) => !worker.includes(`"${path}"`));
  assert.deepEqual(missing, []);
});
