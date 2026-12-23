import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { matchesPrevious } from "./back-navigation";

const here = "https://synapse.test/play/summary?id=7";
const url = (path: string) => new URL(path, "https://synapse.test");

describe("back navigation", () => {
  it("steps back when the page before is where the arrow points", () => {
    assert.ok(matchesPrevious("/skills/addition", url("/skills/addition"), here));
    // A target without a query keeps the page's own query (the hub's tab, a preset).
    assert.ok(matchesPrevious("/", url("/?tab=games"), here));
    assert.ok(matchesPrevious("/#games", url("/"), here));
  });

  it("replaces instead when the page before is somewhere else", () => {
    assert.ok(!matchesPrevious("/skills/addition", url("/play?id=7"), here), "the finished session");
    assert.ok(!matchesPrevious("/skills/addition", url("/skills/subtraction"), here));
    assert.ok(!matchesPrevious("/progress?skill=addition", url("/progress?skill=division"), here));
    assert.ok(!matchesPrevious("/", new URL("https://elsewhere.test/"), here), "another site");
    assert.ok(!matchesPrevious("/", null, here), "the first page of the tab, or no Navigation API");
  });
});
