import assert from "node:assert/strict";
import { test } from "node:test";
import { isMood, moodByValue, moodChartValue } from "./mood";

test("l'humeur va de 1 à 5 et se place de 2 à 10 sur le graphique", () => {
  assert.equal(isMood(0), false);
  assert.equal(isMood(1), true);
  assert.equal(isMood(5), true);
  assert.equal(isMood(6), false);
  assert.equal(moodByValue(4)?.label, "Bien");
  assert.equal(moodByValue(null), null);
  assert.deepEqual([1, 2, 3, 4, 5].map((value) => moodChartValue(value)), [2, 4, 6, 8, 10]);
  assert.equal(moodChartValue(9), null);
});
