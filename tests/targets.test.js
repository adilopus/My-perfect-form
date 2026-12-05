import test from "node:test";
import assert from "node:assert/strict";
import { calculateTargets } from "../src/targets.js";

const base = { weight: 100, height: 180, age: 35, sex: "male", activity: "light", pace: 0.005 };

test("calculates personalized maintenance, calorie and macro targets", () => {
  const result = calculateTargets(base);
  assert.equal(result.bmr, 1980);
  assert.ok(result.maintenance > result.calories);
  assert.ok(result.calories > 0);
  assert.ok(result.protein > 0 && result.fat > 0 && result.carbs >= 0);
  assert.ok(result.weeklyRateKg > 0);
});

test("caps the requested deficit at twenty percent of estimated maintenance", () => {
  const result = calculateTargets({ ...base, weight: 250, pace: 0.0075 });
  assert.equal(result.paceCapped, true);
  assert.ok(result.deficit <= Math.round(result.maintenance * 0.2) + 1);
});

test("rejects invalid and under-18 profiles", () => {
  assert.throws(() => calculateTargets({ ...base, age: 17 }), /18/);
  assert.throws(() => calculateTargets({ ...base, weight: 0 }), /Вес/);
});
