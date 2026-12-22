import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MAX_RECENT, parseRecent } from "./recent";

describe("recently opened hub cards", () => {
  it("keeps the newest first, once each, up to the limit", () => {
    assert.deepEqual(parseRecent(["game:sprintduel", "skill:addition", "game:sprintduel", "game:sudoku", "game:zip", "game:queens"]), ["game:sprintduel", "skill:addition", "game:sudoku", "game:zip"]);
    assert.equal(parseRecent(Array.from({ length: 10 }, (_, i) => `k${i}`)).length, MAX_RECENT);
  });
  it("reads damaged data as empty", () => {
    assert.deepEqual(parseRecent("junk"), []);
    assert.deepEqual(parseRecent([1, null, "", "skill:division"]), ["skill:division"]);
  });
});
