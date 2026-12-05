import test from "node:test";
import assert from "node:assert/strict";
import { parseWorkoutEntry } from "../src/activity.js";

test("распознаёт прогулку и длительность", () => {
  const result = parseWorkoutEntry("Прогулялся по улице прогулочным шагом 20 минут", "2026-12-05T10:00:00.000Z");
  assert.equal(result.kind, "Прогулка");
  assert.equal(result.duration, 20);
  assert.deepEqual(result.exercises, []);
});

test("распознаёт силовую тренировку, подходы, повторения и вес", () => {
  const result = parseWorkoutEntry("4 подхода с гантелями по 12 кг по 8 раз");
  assert.equal(result.kind, "Силовая тренировка");
  assert.deepEqual(result.exercises, [{ sets: 4, reps: 8, weightKg: 12 }]);
});

test("переводит часы в минуты и сохраняет исходное описание", () => {
  const result = parseWorkoutEntry("Бегал 1,5 часа");
  assert.equal(result.duration, 90);
  assert.equal(result.title, "Бегал 1,5 часа");
});

test("не принимает пустую запись", () => {
  assert.throws(() => parseWorkoutEntry("   "), /не может быть пустым/);
});
