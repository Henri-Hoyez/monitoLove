import assert from "node:assert/strict";
import { test } from "node:test";
import { isMood, lastMoodValue, moodByValue, moodChartValue, moodLine, sortMoodNotes } from "./mood";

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

test("les humeurs se rangent de l'heure la plus tôt à la plus tardive", () => {
  const notes = sortMoodNotes([
    { id: "b", mood: 2, time: "18:10", context: null },
    { id: "a", mood: 4, time: "09:05", context: null },
  ]);
  assert.deepEqual(
    notes.map((note) => note.time),
    ["09:05", "18:10"],
  );
  assert.equal(moodLine("09:05", "Bien"), "09:05 Bien");
  assert.equal(moodLine("09:05", "Bien", "un appel"), "09:05 Bien · un appel");
  assert.equal(moodLine(null, "Très bien"), "Très bien");
});

test("le graphique garde la dernière humeur de la journée", () => {
  assert.equal(
    lastMoodValue([
      { mood: 4, occurredAt: new Date("2026-12-20T08:00:00Z") },
      { mood: 2, occurredAt: new Date("2026-12-20T16:00:00Z") },
    ]),
    2,
  );
  assert.equal(lastMoodValue([]), null);
});
