import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, levelFor, nextQuestion, promptOf, type Question } from "./questions";
import { COUNTDOWN_MS, answer, check, createSprint, expectedScore, performance, score, skip, tick, timeLeftMs, type AnswerRecord } from "./engine";
import { parseStats } from "./storage";
import { updateRating } from "@/features/rating/lib/elo";

/** A repeatable stream of numbers in [0, 1). */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const evaluate = (q: Question) => q.operands.slice(1).reduce((acc, n, i) => (q.ops[i] === "+" ? acc + n : q.ops[i] === "−" ? acc - n : q.ops[i] === "×" ? acc * n : acc / n), q.operands[0]);

describe("Sprint Duel questions", () => {
  it("picks the level from the rating", () => {
    assert.equal(levelFor(100).index, 1);
    assert.equal(levelFor(1000).index, 3);
    assert.equal(levelFor(1299).index, 3);
    assert.equal(levelFor(2500).index, 6);
  });

  for (const level of LEVELS) {
    it(`gives whole, non-negative, correct answers at level ${level.index}`, () => {
      const rng = seeded(level.index);
      let previous: Question | null = null;
      const kinds = new Set<string>();
      let threes = 0;
      for (let i = 0; i < 2000; i++) {
        const q = nextQuestion(level, rng, previous);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0, promptOf(q));
        assert.equal(evaluate(q), q.answer, promptOf(q));
        if (q.kind === "sub" && q.operands.length === 3) {
          const first = q.ops[0] === "+" ? q.operands[0] + q.operands[1] : q.operands[0] - q.operands[1];
          assert.ok(first >= 0, promptOf(q));
        }
        assert.notDeepEqual(q, previous);
        kinds.add(q.kind);
        if (q.operands.length === 3) threes += 1;
        previous = q;
      }
      assert.deepEqual([...kinds].sort(), ["add", "div", "mul", "sub"]);
      assert.ok(threes > 100, "sums of three numbers come up");
    });
  }
});

describe("Sprint Duel answers", () => {
  const q: Question = { kind: "add", operands: [56, 9], ops: ["+"], answer: 65 };
  it("is right as soon as it matches and wrong once it is as long as the answer", () => {
    assert.equal(check(q, "6"), "typing");
    assert.equal(check(q, "65"), "correct");
    assert.equal(check(q, "64"), "wrong");
    assert.equal(check(q, "6", true), "wrong");
  });

  it("runs a match: countdown, answers, skips, and the bell", () => {
    let s = createSprint(60, 1000, 0, seeded(1));
    assert.equal(s.phase, "countdown");
    s = tick(s, COUNTDOWN_MS);
    assert.equal(s.phase, "playing");
    const first = s.question;
    const wrong = answer(s, String(first.answer + 1).padStart(String(first.answer).length, "9"), COUNTDOWN_MS + 500, seeded(2));
    assert.equal(wrong.result, "wrong");
    assert.equal(wrong.state.wrongNow, 1);
    const right = answer(wrong.state, String(first.answer), COUNTDOWN_MS + 2000, seeded(3));
    assert.equal(right.result, "correct");
    assert.deepEqual(right.state.records[0], { question: first, ms: 2000, wrong: 1, skipped: false });
    s = skip(right.state, COUNTDOWN_MS + 3000, seeded(4));
    assert.equal(score(s.records), 1);
    assert.equal(s.records[1].skipped, true);
    s = tick(s, COUNTDOWN_MS + 60_000);
    assert.equal(s.phase, "over");
    assert.equal(timeLeftMs(s, COUNTDOWN_MS + 60_000), 0);
    assert.equal(answer(s, String(s.question.answer), COUNTDOWN_MS + 60_001, seeded(5)).result, "typing");
  });
});

describe("Sprint Duel rating", () => {
  const level = levelFor(1000);
  const rng = seeded(9);
  const questions = Array.from({ length: 60 }, () => nextQuestion(level, rng));
  const records = (n: number, wrong = 0): AnswerRecord[] => questions.slice(0, n).map((question, i) => ({ question, ms: 2000, wrong: i < wrong ? 1 : 0, skipped: false }));

  it("expects more from a higher rating and a longer match", () => {
    assert.ok(expectedScore(1200, 60, questions) > expectedScore(1000, 60, questions));
    assert.ok(expectedScore(1000, 120, questions) > expectedScore(1000, 60, questions));
  });

  it("leaves the rating alone at the expected score, raises it above and lowers it below", () => {
    const expected = expectedScore(1000, 60, questions);
    const at = performance(records(Math.round(expected)), Math.round(expected));
    assert.equal(at, 0.5);
    assert.equal(updateRating(1000, { performance: at, difficulty: 0.5, opponent: 1000 }), 1000);
    assert.ok(updateRating(1000, { performance: performance(records(Math.round(expected * 1.4)), expected), difficulty: 0.5, opponent: 1000 }) > 1000);
    assert.ok(updateRating(1000, { performance: performance(records(Math.round(expected * 0.6)), expected), difficulty: 0.5, opponent: 1000 }) < 1000);
  });

  it("counts wrong answers against the score", () => {
    assert.ok(performance(records(20, 6), 20) < performance(records(20), 20));
  });
});

describe("Sprint Duel record", () => {
  it("reads only sane values", () => {
    assert.deepEqual(parseStats({ played: 3, best: { 60: 26, 90: 5, 120: -1 } }), { played: 3, best: { 60: 26 } });
    assert.deepEqual(parseStats("junk"), { played: 0, best: {} });
  });
});
