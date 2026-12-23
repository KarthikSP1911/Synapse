import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import type { Run } from "@/features/rewards/server/wallet";
import type { TimeRecord } from "@/features/screentime/lib/types";
import { loadTimeRecords, loadTimeTotals, upsertTimeRecords } from "./screen-time";

// The real migration and SQL, on an in-process Postgres.

let run: Run;
let db: PGlite;

before(async () => {
  db = new PGlite();
  await db.exec(`CREATE TABLE users (id serial PRIMARY KEY, email varchar(254) NOT NULL)`);
  await db.exec(`INSERT INTO users (id, email) VALUES (1, 'a@example.com'), (2, 'b@example.com'), (3, 'c@example.com')`);
  const file = join(process.cwd(), "src", "db", "migrations", "0014_screen_time.sql");
  for (const statement of readFileSync(file, "utf8").split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean)) await db.exec(statement);
  const dialect = new PgDialect();
  run = async (query) => {
    const { sql, params } = dialect.sqlToQuery(query);
    return (await db.query<Record<string, unknown>>(sql, params as unknown[])).rows;
  };
});

const H = Date.UTC(2026, 11, 21, 10, 30);
const rec = (over: Partial<TimeRecord> = {}): TimeRecord => ({ clientId: "session-0001", activity: "game:sudoku", hourStart: H, activeMs: 300_000, startedAt: H + 1000, endedAt: H + 400_000, ...over });

describe("screen time in the database", () => {
  it("keeps the larger copy of a record however often it arrives", async () => {
    await upsertTimeRecords(run, 1, [rec()]);
    await upsertTimeRecords(run, 1, [rec({ activeMs: 600_000, endedAt: H + 700_000 })]);
    await upsertTimeRecords(run, 1, [rec({ activeMs: 100_000 })]);
    const rows = await loadTimeRecords(run, 1, H - 1, H + 1);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], rec({ activeMs: 600_000, endedAt: H + 700_000 }));
  });

  it("reads a range and the all-time totals of one user only", async () => {
    await upsertTimeRecords(run, 1, [rec({ clientId: "session-0002", activity: "game:zip", hourStart: H + 3_600_000, startedAt: H + 3_600_000, endedAt: H + 3_700_000, activeMs: 50_000 })]);
    await upsertTimeRecords(run, 2, [rec({ activeMs: 999_000, endedAt: H + 1_000_000 })]);
    assert.equal((await loadTimeRecords(run, 1, H, H + 3_600_000)).length, 1);
    assert.equal((await loadTimeRecords(run, 1, H, H + 7_200_000)).length, 2);
    const { totals, since } = await loadTimeTotals(run, 1);
    assert.deepEqual(totals, { "game:sudoku": 600_000, "game:zip": 50_000 });
    assert.equal(since, H + 1000);
  });

  it("skips menu time saved by earlier versions", async () => {
    await upsertTimeRecords(run, 3, [rec({ clientId: "session-0009", activity: "app" as never, startedAt: H - 500_000 })]);
    await upsertTimeRecords(run, 3, [rec({ clientId: "session-0010", hourStart: H + 3_600_000, startedAt: H + 3_600_000, endedAt: H + 3_700_000, activeMs: 50_000 })]);
    assert.deepEqual((await loadTimeRecords(run, 3, H, H + 7_200_000)).map((r) => r.activity), ["game:sudoku"]);
    const { totals, since } = await loadTimeTotals(run, 3);
    assert.deepEqual(totals, { "game:sudoku": 50_000 });
    assert.equal(since, H + 3_600_000, "tracking starts with the first game");
  });

  it("refuses an impossible active time", async () => {
    await assert.rejects(upsertTimeRecords(run, 1, [rec({ clientId: "session-0003", activeMs: 4_000_000 })]));
  });
});
