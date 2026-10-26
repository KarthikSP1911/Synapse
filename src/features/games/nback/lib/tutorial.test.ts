import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lessonProblems } from "@/features/games/shared/lib/tutorial";
import { STREAM_BIT } from "./types";
import { DRILL_1BACK, DRILL_2BACK, DRILL_MEMORY, DRILL_ROUND, DRILL_STREAMS, expectedMask, matchCount, nbackLesson, next, perfect, press, type Drill } from "./tutorial";

/** Plays a drill by marking exactly what matches and moving on until it ends. */
function play(start: Drill, mistakeAt: number | null = null): Drill {
  let drill = start;
  while (!drill.finished) {
    const mask = expectedMask(drill, drill.at) ^ (drill.at === mistakeAt ? STREAM_BIT.position : 0);
    for (const stream of ["position", "color", "letter"] as const) if (mask & STREAM_BIT[stream]) drill = press(drill, stream);
    drill = next(drill);
  }
  return drill;
}

describe("n-back tutorial", () => {
  it("is a sound lesson: every drill starts undone and Show me finishes it", () => {
    assert.deepEqual(lessonProblems(nbackLesson()), []);
  });

  it("has matches to find in every drill, and never in the first n flashes", () => {
    for (const make of [DRILL_1BACK, DRILL_2BACK, DRILL_MEMORY, DRILL_STREAMS, DRILL_ROUND]) {
      const drill = make();
      assert.ok(matchCount(drill) >= 2, "at least two matches");
      assert.ok(matchCount(drill) < drill.trials.length - drill.n, "not every flash matches");
      for (let i = 0; i < drill.n; i++) assert.equal(expectedMask(drill, i), 0);
    }
  });

  it("is done only when every flash was judged right", () => {
    const steps = nbackLesson().practice;
    for (const step of steps) {
      assert.equal(step.isDone(play(step.start)), true, step.id);
      assert.equal(step.isDone(play(step.start, step.start.n + 1)), false, `${step.id} with a mistake`);
      assert.equal(step.isDone(perfect(step.start)), true, step.id);
    }
  });

  it("explains a missed match and a false alarm in words", () => {
    let drill = DRILL_1BACK();
    drill = next(drill); // flash 1: nothing to mark
    drill = next(drill); // flash 2 (4) does not match flash 1 (0): nothing to mark
    drill = next(drill); // flash 3 (4) matches flash 2 and was not marked
    assert.equal(drill.mistakes, 1);
    assert.match(drill.message ?? "", /matched flash 2/);
    drill = press(drill, "position");
    drill = next(drill); // flash 4 (8) does not match flash 3 but was marked
    assert.match(drill.message ?? "", /did not match/);
  });

  it("does nothing for a stream that is off, and stops once finished", () => {
    const drill = DRILL_1BACK();
    assert.equal(press(drill, "color"), drill);
    const done = play(drill);
    assert.equal(next(done), done);
    assert.equal(press(done, "position"), done);
  });
});
