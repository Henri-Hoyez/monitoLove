import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarFrame } from "./activity-calendar";

test("une activité qui aide reste hors du calendrier", () => {
  assert.deepEqual(calendarFrame("SUPPORT", false, 60), { framed: false, maxMinutes: null });
  assert.deepEqual(calendarFrame("SUPPORT", true, 60), {
    error: "Une activité qui aide reste en dehors du calendrier.",
  });
});

test("une activité qui coûte garde un maximum, une régulation non", () => {
  assert.deepEqual(calendarFrame("COST", false, 240), { framed: false, maxMinutes: null });
  assert.deepEqual(calendarFrame("COST", true, null), { framed: true, maxMinutes: null });
  assert.deepEqual(calendarFrame("COST", true, 240), { framed: true, maxMinutes: 240 });
  assert.equal("error" in calendarFrame("COST", true, 15), true);
  assert.equal("error" in calendarFrame("COST", true, 721), true);
  assert.deepEqual(calendarFrame("REGULATION", true, 240), { framed: true, maxMinutes: null });
});
