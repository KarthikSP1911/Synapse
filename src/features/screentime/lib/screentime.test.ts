import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ScreenTimeTracker, CLOCKED_IDLE_MS, IDLE_MS } from "./tracker";
import { activityLabel, isActivityId } from "./activities";
import { parseTimeRecord } from "./records";
import { markTimeSent, mergeIntoDevice, parseDeviceScreenTime, pendingTimeRecords, saveTimeRecords, screenTimeKey, trimDeviceScreenTime, isPending } from "./storage";
import { dailyTrend, formatDuration, neededRanges, rangeOf, shiftAnchor, summarize } from "./summary";
import type { TimeRecord } from "./types";
import { dayStart, localHour, localHourStart, HOUR_MS } from "./zone";

const MIN = 60_000;
const UTC = "UTC";
/** 2026-12-21 is a Monday. */
const MON = Date.UTC(2026, 11, 21, 10, 0, 0);

function tracker(timeZone = UTC, now = MON, breakAfter: number | null = null) {
  let n = 0;
  const breaks: number[] = [];
  const t = new ScreenTimeTracker({ timeZone, newId: () => `session-${String(++n).padStart(4, "0")}`, breakAfterMs: () => breakAfter, onBreakDue: (ms) => breaks.push(ms) }, now);
  return { t, breaks };
}

const total = (records: TimeRecord[], activity?: string) => records.filter((r) => !activity || r.activity === activity).reduce((s, r) => s + r.activeMs, 0);

describe("time zones", () => {
  it("finds local hour starts, also for half-hour offsets", () => {
    const at = Date.UTC(2026, 11, 21, 10, 47, 12, 345);
    assert.equal(localHourStart(at, UTC), Date.UTC(2026, 11, 21, 10, 0));
    // India is UTC+5:30: 10:47 UTC is 16:17 local, whose hour began at 10:30 UTC.
    assert.equal(localHourStart(at, "Asia/Kolkata"), Date.UTC(2026, 11, 21, 10, 30));
    assert.equal(localHour(at, "Asia/Kolkata"), 16);
    assert.equal(dayStart("2026-12-21", "Asia/Kolkata"), Date.UTC(2026, 11, 20, 18, 30));
    assert.equal(dayStart("2026-03-08", "America/New_York"), Date.UTC(2026, 2, 8, 5));
  });
});

describe("tracker", () => {
  it("counts a self-paced game only up to a minute after the last input", () => {
    const { t } = tracker();
    t.setVisible(true, MON);
    const game = t.play("game:sudoku", {}, MON);
    t.input(MON + MIN);
    t.input(MON + 2 * MIN);
    // Idle for 10 minutes: only the first minute of it counts.
    game.release(MON + 12 * MIN);
    const records = t.drain(MON + 12 * MIN);
    assert.equal(total(records, "game:sudoku"), 2 * MIN + IDLE_MS);
  });

  it("counts a clocked game without input, up to its longer limit", () => {
    const { t } = tracker();
    t.setVisible(true, MON);
    const game = t.play("game:sprintduel", { clocked: true }, MON);
    game.release(MON + 3 * MIN);
    assert.equal(total(t.drain(MON + 3 * MIN), "game:sprintduel"), 3 * MIN);

    const { t: t2 } = tracker();
    t2.setVisible(true, MON);
    t2.play("game:nback", { clocked: true }, MON);
    assert.equal(total(t2.drain(MON + 20 * MIN), "game:nback"), CLOCKED_IDLE_MS);
  });

  it("counts nothing while hidden, paused or outside a game", () => {
    const { t } = tracker();
    t.setVisible(true, MON);
    const game = t.play("game:queens", {}, MON);
    t.input(MON + 30_000);
    t.setVisible(false, MON + MIN);
    t.setVisible(true, MON + 30 * MIN);
    game.update({ paused: true }, MON + 31 * MIN);
    t.input(MON + 31.5 * 60_000);
    game.update({ paused: false }, MON + 32 * MIN);
    game.release(MON + 33 * MIN);
    const records = t.drain(MON + 33 * MIN);
    assert.equal(total(records, "game:queens"), 3 * MIN);
    // Menus and other pages are not counted at all.
    t.input(MON + 34 * MIN);
    assert.equal(total(t.drain(MON + 36 * MIN)), 0);
    assert.equal(total(records), 3 * MIN);
  });

  it("splits a session at local hour boundaries", () => {
    const start = Date.UTC(2026, 11, 21, 10, 50);
    const { t } = tracker("Asia/Kolkata", start);
    t.setVisible(true, start);
    t.play("practice:multiplication", { clocked: true }, start);
    const records = t.drain(start + 4 * MIN);
    // 16:20-16:24 local: one hour. Now one that crosses 17:00 local (11:30 UTC).
    assert.equal(records.length, 1);
    const later = Date.UTC(2026, 11, 21, 11, 28);
    t.input(later - MIN);
    const more = t.drain(later + 4 * MIN);
    assert.deepEqual(
      more.map((r) => r.hourStart),
      [Date.UTC(2026, 11, 21, 10, 30), Date.UTC(2026, 11, 21, 11, 30)]
    );
    assert.equal(more[1].activeMs, 2 * MIN);
    assert.ok(more.every((r) => r.clientId === records[0].clientId));
  });

  it("gives every game a session of its own", () => {
    const { t } = tracker();
    t.setVisible(true, MON);
    t.play("game:zip", {}, MON).release(MON + 30_000);
    t.play("game:zip", {}, MON + 30_000).release(MON + MIN);
    const ids = new Set(t.drain(MON + MIN).filter((r) => r.activity === "game:zip").map((r) => r.clientId));
    assert.equal(ids.size, 2);
  });

  it("asks for a break when a game ends after the interval, and not mid-game", () => {
    const { t, breaks } = tracker(UTC, MON, 20 * MIN);
    t.setVisible(true, MON);
    const first = t.play("game:mindsprint", { clocked: true }, MON);
    t.input(MON + 4 * MIN);
    first.release(MON + 8 * MIN);
    const second = t.play("game:mindsprint", { clocked: true }, MON + 9 * MIN);
    for (let m = 10; m <= 22; m += 2) t.input(MON + m * MIN);
    assert.deepEqual(breaks, []);
    second.release(MON + 23 * MIN);
    assert.equal(breaks.length, 1);
    assert.ok(breaks[0] >= 20 * MIN);
  });

  it("starts the break count again after five minutes away", () => {
    const { t, breaks } = tracker(UTC, MON, 15 * MIN);
    t.setVisible(true, MON);
    t.play("game:recall", { clocked: true }, MON).release(MON + 10 * MIN);
    t.setVisible(false, MON + 10 * MIN);
    t.setVisible(true, MON + 20 * MIN);
    t.play("game:recall", { clocked: true }, MON + 20 * MIN).release(MON + 30 * MIN);
    assert.deepEqual(breaks, []);
  });
});

const rec = (over: Partial<TimeRecord>): TimeRecord => ({
  clientId: "session-0001",
  activity: "game:sudoku",
  hourStart: Date.UTC(2026, 11, 21, 10),
  activeMs: 10 * MIN,
  startedAt: Date.UTC(2026, 11, 21, 10),
  endedAt: Date.UTC(2026, 11, 21, 10, 20),
  ...over,
});

describe("records", () => {
  it("accepts a sound record and rejects impossible ones", () => {
    assert.ok(parseTimeRecord(rec({}), MON + HOUR_MS).ok);
    assert.equal(parseTimeRecord(rec({ activity: "game:chess" as never })).ok, false);
    assert.equal(parseTimeRecord(rec({ activeMs: 30 * MIN })).ok, false, "more than the stretch it covers");
    assert.equal(parseTimeRecord(rec({ endedAt: Date.UTC(2026, 11, 21, 11, 30) })).ok, false, "outside its hour");
    assert.equal(parseTimeRecord(rec({ hourStart: Date.UTC(2026, 11, 21, 10, 7) })).ok, false, "not an hour start");
    assert.equal(parseTimeRecord(rec({}), Date.UTC(2026, 11, 21, 9)).ok, false, "in the future");
  });

  it("knows the activities", () => {
    assert.ok(isActivityId("game:dotsboxes"));
    assert.ok(isActivityId("practice:exponents"));
    assert.ok(!isActivityId("game:wordrecall"));
    assert.ok(!isActivityId("app"), "menu time from earlier versions is dropped");
    assert.equal(activityLabel("game:game2048"), "2048");
  });
});

describe("device storage", () => {
  it("keeps the larger copy of a record and its confirmed time", () => {
    let data = mergeIntoDevice({ since: null, records: [], archive: {} }, [rec({ activeMs: 5 * MIN, endedAt: Date.UTC(2026, 11, 21, 10, 5) })]);
    data.records[0].sentMs = 5 * MIN;
    data = mergeIntoDevice(data, [rec({})]);
    assert.equal(data.records.length, 1);
    assert.equal(data.records[0].activeMs, 10 * MIN);
    assert.equal(data.records[0].sentMs, 5 * MIN);
    assert.ok(isPending(data.records[0]));
    assert.equal(data.since, rec({}).startedAt);
  });

  it("folds a guest's old records into the all-time total, and drops an account's sent ones", () => {
    const old = rec({ clientId: "session-old1", hourStart: Date.UTC(2024, 0, 1, 10), startedAt: Date.UTC(2024, 0, 1, 10), endedAt: Date.UTC(2024, 0, 1, 10, 20) });
    const data = { since: old.startedAt, records: [old, rec({})], archive: {} };
    const guest = trimDeviceScreenTime(data, false, MON);
    assert.equal(guest.records.length, 1);
    assert.equal(guest.archive["game:sudoku"], 10 * MIN);
    const user = trimDeviceScreenTime({ ...data, records: [{ ...old, sentMs: old.activeMs }, { ...old, clientId: "session-old2" }] }, true, MON);
    assert.deepEqual(user.records.map((r) => r.clientId), ["session-old2"]);
  });

  it("round-trips through storage and tracks what is pending", () => {
    const memory = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    };
    const store = { key: "mathz:user:v1:7", syncable: true };
    assert.ok(saveTimeRecords(store, [rec({})], MON));
    assert.equal(pendingTimeRecords(store.key).length, 1);
    markTimeSent(store.key, [{ clientId: "session-0001", hourStart: rec({}).hourStart, activeMs: 10 * MIN }]);
    assert.equal(pendingTimeRecords(store.key).length, 0);
    saveTimeRecords(store, [rec({ activeMs: 15 * MIN, endedAt: Date.UTC(2026, 11, 21, 10, 30) })], MON);
    assert.equal(pendingTimeRecords(store.key).length, 1, "a record that grew is sent again");
    memory.set(screenTimeKey("broken"), "{not json");
    assert.deepEqual(parseDeviceScreenTime({ records: [["x"]], archive: { "game:nope": 5 } }), { since: null, records: [], archive: {} });
  });
});

describe("summary", () => {
  const day = (d: number, h: number, ms: number, activity: TimeRecord["activity"] = "game:sudoku", clientId = `s-${d}-${h}-${activity}`.replace(/[^A-Za-z0-9-]/g, "-")): TimeRecord => {
    const hourStart = Date.UTC(2026, 11, d, h);
    return { clientId, activity, hourStart, activeMs: ms, startedAt: hourStart, endedAt: hourStart + ms };
  };

  it("works out ranges with Monday weeks", () => {
    assert.deepEqual(rangeOf("week", "2026-12-24"), { start: "2026-12-21", end: "2026-12-27" });
    assert.deepEqual(rangeOf("month", "2026-02-10"), { start: "2026-02-01", end: "2026-02-28" });
    assert.equal(shiftAnchor("month", "2026-03-31", -1), "2026-02-01");
    assert.equal(shiftAnchor("week", "2026-12-24", 1), "2026-12-28");
    assert.deepEqual(rangeOf("year", "2026-07-04"), { start: "2026-01-01", end: "2026-12-31" });
    assert.equal(shiftAnchor("year", "2026-07-04", -1), "2025-01-01");
    // This year, which holds this week, the month and the 30-day trend.
    assert.deepEqual(neededRanges("day", "2026-12-22", "2026-12-22"), [{ start: "2026-01-01", end: "2026-12-31" }]);
    // A week running into the next year stretches it.
    assert.deepEqual(neededRanges("day", "2026-12-30", "2026-12-30"), [{ start: "2026-01-01", end: "2027-01-03" }]);
    // The year view also sets this year against the last one.
    assert.deepEqual(neededRanges("year", "2026-12-22", "2026-12-22"), [{ start: "2025-01-01", end: "2026-12-31" }]);
    // An old week loads on its own, not the months in between.
    assert.deepEqual(neededRanges("week", "2024-03-06", "2026-12-22"), [
      { start: "2024-02-26", end: "2024-03-10" },
      { start: "2026-01-01", end: "2026-12-31" },
    ]);
  });

  it("adds up tiles, chart, breakdown and patterns", () => {
    const records = [
      day(21, 10, 30 * MIN),
      day(21, 23, 20 * MIN, "game:queens"),
      day(22, 9, 40 * MIN, "practice:addition"),
      day(14, 10, 60 * MIN), // the week before
    ];
    const s = summarize({ records, allTime: { "game:sudoku": 5 * HOUR_MS }, period: "week", anchor: "2026-12-22", today: "2026-12-22", timeZone: UTC, sinceDay: null });
    assert.equal(s.total, 90 * MIN);
    assert.equal(s.tiles.today, 40 * MIN);
    assert.equal(s.tiles.week, 90 * MIN);
    assert.equal(s.tiles.month, 150 * MIN);
    assert.equal(s.tiles.year, 150 * MIN);
    assert.equal(s.tiles.allTime, 5 * HOUR_MS);
    // Two days passed this week (90 min) against seven last week (60 min).
    assert.equal(s.tiles.dailyAverage, 45 * MIN);
    assert.equal(s.chart.average, 45 * MIN);
    assert.ok(Math.abs((s.tiles.change ?? 0) - (45 / (60 / 7) - 1)) < 1e-9);
    assert.equal(s.chart.buckets.length, 7);
    assert.equal(s.chart.buckets[0].label, "Mon");
    assert.equal(s.chart.buckets[0].total, 50 * MIN);
    assert.deepEqual(s.breakdown.map((r) => r.activity), ["practice:addition", "game:sudoku", "game:queens"]);
    assert.equal(s.patterns.sessions, 3);
    assert.equal(s.patterns.longestMs, 40 * MIN);
    assert.equal(s.patterns.lateNightMs, 20 * MIN);
    assert.equal(s.patterns.peakHour, 9);
    assert.equal(s.patterns.heatmap?.[0][23], 20 * MIN);
  });

  it("does not count days before tracking began in the average", () => {
    const s = summarize({ records: [day(22, 10, 60 * MIN)], allTime: {}, period: "month", anchor: "2026-12-22", today: "2026-12-23", timeZone: UTC, sinceDay: "2026-12-22" });
    assert.equal(s.tiles.dailyAverage, 30 * MIN);
    assert.equal(s.tiles.change, null);
  });

  it("shows a year as months, with a monthly average over the tracked ones", () => {
    const at = (month: number, d: number, ms: number): TimeRecord => {
      const hourStart = Date.UTC(2026, month, d, 10);
      return { clientId: `s-${month}-${d}`, activity: "game:zip", hourStart, activeMs: ms, startedAt: hourStart, endedAt: hourStart + ms };
    };
    const records = [at(10, 5, 30 * MIN), at(11, 1, 60 * MIN), at(11, 20, 30 * MIN)];
    const s = summarize({ records, allTime: {}, period: "year", anchor: "2026-12-22", today: "2026-12-22", timeZone: UTC, sinceDay: "2026-11-05" });
    assert.equal(s.chart.buckets.length, 12);
    assert.deepEqual([s.chart.buckets[0].label, s.chart.buckets[11].title], ["Jan", "December 2026"]);
    assert.equal(s.chart.buckets[10].total, 30 * MIN);
    assert.equal(s.chart.buckets[11].total, 90 * MIN);
    // Tracked in November and December only, so the months before do not drag the average down.
    assert.equal(s.chart.average, 60 * MIN);
    assert.equal(s.tiles.year, 120 * MIN);
    assert.ok(s.patterns.heatmap);
  });

  it("buckets a day by local hour", () => {
    // 18:30 UTC on the 21st is midnight on the 22nd in India.
    const r: TimeRecord = { clientId: "s-ist-1", activity: "game:zip", hourStart: Date.UTC(2026, 11, 21, 18, 30), activeMs: 10 * MIN, startedAt: Date.UTC(2026, 11, 21, 18, 30), endedAt: Date.UTC(2026, 11, 21, 18, 40) };
    const s = summarize({ records: [r], allTime: {}, period: "day", anchor: "2026-12-22", today: "2026-12-22", timeZone: "Asia/Kolkata", sinceDay: null });
    assert.equal(s.chart.buckets[0].total, 10 * MIN);
    assert.equal(s.patterns.lateNightMs, 10 * MIN);
    assert.equal(s.patterns.heatmap, null);
  });

  it("stacks all but the top activities as Other", () => {
    const activities = ["game:sudoku", "game:zip", "game:queens", "game:patches", "game:nback", "game:recall", "game:minesweeper"] as const;
    const records = activities.map((a, i) => day(22, 10 + i, (10 - i) * MIN, a));
    const s = summarize({ records, allTime: {}, period: "day", anchor: "2026-12-22", today: "2026-12-22", timeZone: UTC, sinceDay: null });
    assert.deepEqual(s.chart.series.map((x) => x.id), ["game:sudoku", "game:zip", "game:queens", "game:patches", "game:nback", "other"]);
    assert.equal(s.chart.buckets[16].values.other, 4 * MIN);
  });

  it("traces the last 30 days and averages only the tracked ones", () => {
    const { points, average } = dailyTrend([day(22, 10, 30 * MIN), day(21, 9, 10 * MIN), day(1, 9, 99 * MIN)], "2026-12-22", UTC, "2026-12-20");
    assert.equal(points.length, 30);
    assert.equal(points[0].day, "2026-11-23");
    assert.equal(points[0].label, "23 Nov");
    assert.equal(points[8].label, "1 Dec");
    assert.equal(points[29].total, 30 * MIN);
    assert.equal(points[8].total, 99 * MIN);
    // Tracked since the 20th: three days, 40 minutes.
    assert.equal(average, 40 * MIN / 3);
  });

  it("formats durations", () => {
    assert.equal(formatDuration(0), "0 min");
    assert.equal(formatDuration(42_000), "42 s");
    assert.equal(formatDuration(65 * MIN), "1 h 5 min");
    assert.equal(formatDuration(120 * MIN), "2 h");
  });
});
