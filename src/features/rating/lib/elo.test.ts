import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { INITIAL_RATING, MIN_RATING, expectedScore, updateRating } from "./elo";

describe("updateRating", () => {
  it("rises after a perfect session and falls after a failed one", () => {
    assert.ok(updateRating(INITIAL_RATING, { performance: 1, difficulty: 0.5 }) > INITIAL_RATING);
    assert.ok(updateRating(INITIAL_RATING, { performance: 0, difficulty: 0.5 }) < INITIAL_RATING);
  });
  it("rewards beating a harder session more than an easier one", () => {
    const hard = updateRating(INITIAL_RATING, { performance: 0.8, difficulty: 1 });
    const easy = updateRating(INITIAL_RATING, { performance: 0.8, difficulty: 0 });
    assert.ok(hard > easy);
  });
  it("never drops below the floor and ignores out-of-range input", () => {
    assert.equal(updateRating(MIN_RATING, { performance: 0, difficulty: 1 }), MIN_RATING);
    assert.equal(updateRating(INITIAL_RATING, { performance: 5, difficulty: 9 }), updateRating(INITIAL_RATING, { performance: 1, difficulty: 1 }));
    assert.equal(updateRating(INITIAL_RATING, { performance: NaN, difficulty: 0.5 }), updateRating(INITIAL_RATING, { performance: 0, difficulty: 0.5 }));
  });
  it("expects an even score against an opponent of equal rating", () => {
    assert.ok(Math.abs(expectedScore(1000, 1 / 3) - 0.5) < 1e-9);
  });
});
