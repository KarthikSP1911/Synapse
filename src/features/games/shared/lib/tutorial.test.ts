import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canAdvance, lessonProblems, pageAt, pageCount, type Lesson } from "./tutorial";
import { markTutorialSeen, tutorialKey, tutorialSeen } from "./tutorial-seen";

const lesson: Lesson<number> = {
  slides: [{ title: "Goal", body: "Reach 3.", picture: "goal" }],
  practice: [{ id: "count", title: "Count", instruction: "Get to 3.", start: 0, isDone: (n) => n >= 3, explain: (n) => (n > 0 ? `${3 - n} to go` : null), reveal: 3, why: "Three." }],
};

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), data };
};

describe("lesson model", () => {
  it("counts slides then practice steps and finds each page", () => {
    assert.equal(pageCount(lesson), 2);
    assert.equal(pageAt(lesson, 0)?.kind, "slide");
    assert.equal(pageAt(lesson, 1)?.kind, "practice");
    assert.equal(pageAt(lesson, 2), null);
    assert.equal(pageAt(lesson, -1), null);
    assert.equal(pageAt(lesson, 0.5), null);
  });

  it("lets a slide advance always, and a practice step only once it is done", () => {
    const slide = pageAt(lesson, 0)!;
    const step = pageAt(lesson, 1)!;
    assert.equal(canAdvance(slide, 0), true);
    assert.equal(canAdvance(step, 2), false);
    assert.equal(canAdvance(step, 3), true);
  });

  it("reports problems with a lesson that cannot be completed", () => {
    assert.deepEqual(lessonProblems(lesson), []);
    const broken: Lesson<number> = { slides: lesson.slides, practice: [{ ...lesson.practice[0], start: 5 }, { ...lesson.practice[0], reveal: 0 }] };
    const problems = lessonProblems(broken);
    assert.ok(problems.some((p) => p.includes("already done")));
    assert.ok(problems.some((p) => p.includes("does not finish")));
    assert.ok(problems.some((p) => p.includes("duplicate")));
    assert.ok(lessonProblems({ slides: [], practice: [] }).length >= 2);
  });
});

describe("tutorial seen flag", () => {
  it("is false until marked, then true, per game", () => {
    const store = memory();
    assert.equal(tutorialSeen("queens", store), false);
    markTutorialSeen("queens", store);
    assert.equal(tutorialSeen("queens", store), true);
    assert.equal(tutorialSeen("zip", store), false);
    assert.equal(store.data[tutorialKey("queens")], "seen");
  });

  it("keeps the key N-Back already used, so nobody sees its tutorial twice", () => {
    assert.equal(tutorialKey("nback"), "mathz:nback:tutorial");
    assert.equal(tutorialSeen("nback", memory({ "mathz:nback:tutorial": "seen" })), true);
  });

  it("never traps anyone when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    assert.equal(tutorialSeen("zip", blocked), true);
    assert.doesNotThrow(() => markTutorialSeen("zip", blocked));
    assert.equal(tutorialSeen("zip", null), true);
  });
});
