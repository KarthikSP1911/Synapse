import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ABILITIES, configFor, defaultConfig, difficultyOf, parseConfig, type DuelConfig } from "./config";
import { createMatch, decide, submit, tick } from "./engine";
import { factorText, gcd, isCorrect, isPrime, lcm, makeQuestion, nextQuestion, parseFactors, primeFactors, rangeFor } from "./questions";

/** A repeatable stream of numbers in [0, 1). */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("number theory helpers", () => {
  it("computes gcd, lcm and prime factors", () => {
    assert.equal(gcd(48, 36), 12);
    assert.equal(lcm(4, 6), 12);
    assert.deepEqual(primeFactors(360), [2, 2, 2, 3, 3, 5]);
    assert.deepEqual(primeFactors(97), [97]);
    assert.equal(isPrime(97), true);
    assert.equal(isPrime(91), false);
    assert.equal(factorText([2, 2, 2, 3, 5]), "2³ × 3 × 5");
  });
  it("reads typed factorisations in any order and notation", () => {
    assert.deepEqual(parseFactors("5×3×2×2"), [2, 2, 3, 5]);
    assert.deepEqual(parseFactors("2^2 * 3, 5"), [2, 2, 3, 5]);
    assert.equal(parseFactors(""), null);
    assert.equal(parseFactors("1×2"), null);
    assert.equal(parseFactors("2^0"), null);
  });
});

describe("questions", () => {
  const config = { minValue: 10, maxValue: 200, ramp: false, operands: 3 as const };
  it("always has the answer its prompt asks for, inside the range", () => {
    const rng = seeded(7);
    for (let i = 0; i < 400; i++) {
      for (const ability of ABILITIES) {
        const q = makeQuestion(ability, config, 1, rng);
        if (ability === "gcd") assert.equal(q.answer[0], q.operands.reduce(gcd));
        if (ability === "lcm") assert.equal(q.answer[0], q.operands.reduce(lcm));
        if (ability === "mod") assert.equal(q.answer[0], q.operands[0] % q.operands[1]);
        if (ability === "factor") {
          assert.equal(q.answer.reduce((a, b) => a * b, 1), q.operands[0]);
          assert.ok(q.answer.length >= 2 && q.answer.every(isPrime));
        }
        if (ability === "gcd" || ability === "lcm") {
          assert.equal(q.operands.length, 3);
          assert.equal(new Set(q.operands).size, 3);
          assert.ok(q.operands.every((n) => n >= 10 && n <= 200));
        }
      }
    }
  });
  it("accepts the right answer and rejects others", () => {
    const f = { ability: "factor" as const, operands: [12], prompt: "", answer: [2, 2, 3], answerText: "" };
    assert.equal(isCorrect(f, "3×2×2"), true);
    assert.equal(isCorrect(f, "2×6"), false);
    const g = { ability: "gcd" as const, operands: [12, 18], prompt: "", answer: [6], answerText: "6" };
    assert.equal(isCorrect(g, "6"), true);
    assert.equal(isCorrect(g, "06 "), true);
    assert.equal(isCorrect(g, "7"), false);
    assert.equal(isCorrect(g, "6×1"), false);
  });
  it("copes with a very narrow range", () => {
    const rng = seeded(3);
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion("lcm", { minValue: 2, maxValue: 10, ramp: false, operands: 3 }, 1, rng);
      assert.equal(q.operands.length, 3);
    }
  });
  it("ramps the top of the range over ten rounds", () => {
    const c = { minValue: 10, maxValue: 110, ramp: true };
    assert.equal(rangeFor(c, 1)[1], 50);
    assert.equal(rangeFor(c, 10)[1], 110);
    assert.equal(rangeFor({ ...c, ramp: false }, 1)[1], 110);
  });
  it("only asks the abilities that are on", () => {
    const rng = seeded(11);
    for (let i = 0; i < 100; i++) assert.equal(nextQuestion({ ...config, abilities: ["lcm"] }, 1, rng).ability, "lcm");
  });
});

describe("settings", () => {
  it("round-trips and rejects bad values", () => {
    const c = defaultConfig();
    const parsed = parseConfig(JSON.parse(JSON.stringify(c)));
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.ok && parsed.config, c);
    assert.equal(parseConfig({ ...c, abilities: [] }).ok, false);
    assert.equal(parseConfig({ ...c, minValue: 100, maxValue: 105 }).ok, false);
    assert.equal(parseConfig({ ...c, format: "nope" }).ok, false);
    assert.equal(parseConfig(null).ok, false);
  });
  it("names the difficulty a configuration amounts to", () => {
    assert.equal(difficultyOf(configFor("hard")), "hard");
    assert.equal(difficultyOf({ ...configFor("hard"), botSeconds: 6 }), "custom");
  });
});

describe("duel engine", () => {
  const base = (over: Partial<DuelConfig> = {}): DuelConfig => ({ ...configFor("medium"), countdown: 0, format: "race", target: 2, ...over });

  it("lets the player win a round by answering first", () => {
    const c = base({ botSeconds: 30 });
    let s = createMatch(c, 0, seeded(1));
    s = submit(c, s, correctText(s), 1000);
    assert.equal(s.phase, "reveal");
    assert.equal(s.player, 1);
    assert.equal(s.records[0].winner, "player");
  });

  it("locks the player out after a wrong answer, then allows another try", () => {
    const c = base({ botSeconds: 30, lockoutSeconds: 3 });
    let s = createMatch(c, 0, seeded(2));
    s = submit(c, s, "999999", 1000);
    assert.equal(s.phase, "question");
    assert.equal(s.wrongThisRound, 1);
    const locked = submit(c, s, correctText(s), 2000);
    assert.equal(locked.phase, "question");
    s = submit(c, s, correctText(s), 4100);
    assert.equal(s.phase, "reveal");
  });

  it("hands the round to the opponent on a wrong answer when the rule is forfeit", () => {
    const c = base({ botSeconds: 30, wrongRule: "forfeit" });
    let s = createMatch(c, 0, seeded(3));
    s = submit(c, s, "999999", 500);
    assert.equal(s.botScore, 1);
    assert.equal(s.records[0].winner, "bot");
  });

  it("gives the round to the opponent when it answers first and is right", () => {
    const c = base({ botSeconds: 2, botAccuracy: 100 });
    let s = createMatch(c, 0, seeded(4));
    s = tick(c, s, 60_000, seeded(5));
    assert.equal(s.phase, "reveal");
    assert.equal(s.botScore, 1);
  });

  it("takes a wrong opponent out of the round, and drops the round when time runs out", () => {
    const c = base({ botSeconds: 2, botAccuracy: 40, questionSeconds: 5 });
    const rng = () => 0.99; // never within the accuracy
    let s = createMatch(c, 0, rng);
    assert.equal(s.bot.correct, false);
    s = tick(c, s, s.bot.atMs + 1, rng);
    assert.equal(s.botOut, true);
    assert.equal(s.phase, "question");
    s = tick(c, s, 5001, rng);
    assert.equal(s.phase, "reveal");
    assert.equal(s.records[0].winner, "none");
  });

  it("ends a race at the target and reports the result after the reveal", () => {
    const c = base({ botSeconds: 30, target: 1 });
    let s = createMatch(c, 0, seeded(6));
    s = submit(c, s, correctText(s), 1000);
    s = tick(c, s, 1000 + 1700, seeded(7));
    assert.equal(s.phase, "over");
    assert.equal(s.result, "player");
  });

  it("waits out a countdown before the first question", () => {
    const c = base({ countdown: 3 });
    let s = createMatch(c, 0, seeded(8));
    assert.equal(s.phase, "countdown");
    s = tick(c, s, 2999, seeded(8));
    assert.equal(s.phase, "countdown");
    s = tick(c, s, 3000, seeded(8));
    assert.equal(s.phase, "question");
    assert.equal(s.matchAt, 3000);
  });

  it("decides fixed-round and timed matches, with and without sudden death", () => {
    const rounds = base({ format: "rounds", rounds: 3 });
    assert.equal(decide(rounds, { player: 2, botScore: 1, resolved: 2, overtime: false }, false), null);
    assert.equal(decide(rounds, { player: 2, botScore: 1, resolved: 3, overtime: false }, false), "player");
    assert.equal(decide({ ...rounds, suddenDeath: false }, { player: 1, botScore: 1, resolved: 3, overtime: false }, false), "draw");
    assert.equal(decide(rounds, { player: 1, botScore: 1, resolved: 3, overtime: false }, false), null);
    assert.equal(decide(rounds, { player: 2, botScore: 1, resolved: 4, overtime: true }, false), "player");
    const timed = base({ format: "timed" });
    assert.equal(decide(timed, { player: 0, botScore: 1, resolved: 1, overtime: false }, false), null);
    assert.equal(decide(timed, { player: 0, botScore: 1, resolved: 1, overtime: false }, true), "bot");
  });

  it("ends a timed match at the bell", () => {
    const c = base({ format: "timed", matchSeconds: 30, botSeconds: 30 });
    let s = createMatch(c, 0, seeded(9));
    s = submit(c, s, correctText(s), 1000);
    s = tick(c, s, 3000, seeded(9));
    assert.equal(s.phase, "question");
    s = tick(c, s, 31_000, seeded(9));
    assert.equal(s.phase, "over");
    assert.equal(s.result, "player");
  });
});

/** The text that answers the open question. */
function correctText(s: { question: { ability: string; answer: number[] } }): string {
  return s.question.ability === "factor" ? s.question.answer.join("×") : String(s.question.answer[0]);
}
