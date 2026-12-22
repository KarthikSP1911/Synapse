import { test } from "node:test";
import assert from "node:assert/strict";
import { groupHistory } from "./history";
import type { LedgerEntry } from "./types";

let n = 0;
let balance = 0;
const entry = (over: Partial<LedgerEntry> & Pick<LedgerEntry, "key" | "reason">): LedgerEntry => {
  const amount = over.amount ?? 1;
  balance += amount;
  return { id: `t${++n}`, type: "earning", amount, shields: 0, ref: null, at: n * 1000, balanceAfter: balance, ...over };
};

test("clubs a session's coins into one row, placed at its latest coins", () => {
  const oldest = [
    entry({ key: "practice:s1:1", reason: "Correct answer", ref: "s1" }),
    entry({ key: "practice:s1:2", reason: "Correct answer", ref: "s1" }),
    entry({ key: "hint:h1", reason: "Hint", type: "hint_charge", amount: -2, ref: "s1-hint" }),
    entry({ key: "practice:s1:3", reason: "Correct answer", ref: "s1" }),
    entry({ key: "practice:s1:bonus", reason: "Practice session completed", ref: "s1", amount: 5 }),
    entry({ key: "mindsprint:m1:r1", reason: "MindSprint round 1", ref: "m1", amount: 2 }),
    entry({ key: "mindsprint:m1:r3", reason: "MindSprint round 3", ref: "m1", amount: 2 }),
    entry({ key: "queens:q1", reason: "Hard Queens solved", ref: "q1", amount: 20 }),
  ];
  const rows = groupHistory([...oldest].reverse());
  assert.deepEqual(
    rows.map((r) => [r.title, r.detail, r.amount]),
    [
      ["Hard Queens solved", null, 20],
      ["MindSprint session", "2 correct rounds", 4],
      ["Practice session", "3 correct answers + session bonus", 8],
      ["Hint", null, -2],
    ]
  );
  // The group's balance is the one after its latest coins, so balances still read in order.
  assert.equal(rows[2].latest.balanceAfter, oldest[4].balanceAfter);
  assert.deepEqual(rows[2].entries.map((e) => e.key), ["practice:s1:1", "practice:s1:2", "practice:s1:3", "practice:s1:bonus"]);
});
