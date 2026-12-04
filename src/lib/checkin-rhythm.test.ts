import assert from "node:assert/strict";
import { test } from "node:test";
import { nightBounds, rhythmWrites } from "./checkin-rhythm";

const at = (value: string) => new Date(value);

test("la nuit lue au check-in va du coucher d'hier au lever d'aujourd'hui", () => {
  const bounds = nightBounds(
    at("2026-12-03T22:40:00.000Z"),
    at("2026-12-04T22:10:00.000Z"),
    at("2026-12-04T06:15:00.000Z"),
  );
  assert.equal(bounds.bed?.toISOString(), "2026-12-03T22:40:00.000Z");
  assert.equal(bounds.wake?.toISOString(), "2026-12-04T06:15:00.000Z");
});

test("un coucher après minuit reste celui de la nuit, avant le lever", () => {
  const bounds = nightBounds(null, at("2026-12-04T00:20:00.000Z"), at("2026-12-04T07:05:00.000Z"));
  assert.equal(bounds.bed?.toISOString(), "2026-12-04T00:20:00.000Z");
  assert.equal(bounds.wake?.toISOString(), "2026-12-04T07:05:00.000Z");
});

test("un coucher du soir s'écrit la veille, et un coucher après minuit le jour du lever", () => {
  assert.deepEqual(rhythmWrites({ bed: null, wake: "07:15", field: "bed", next: "23:40" }), [
    { day: "yesterday", field: "sleepTime", time: "23:40" },
  ]);
  assert.deepEqual(rhythmWrites({ bed: "23:40", wake: "07:15", field: "bed", next: "00:20" }), [
    { day: "today", field: "sleepTime", time: "00:20" },
    { day: "yesterday", field: "sleepTime", time: null },
  ]);
  assert.deepEqual(rhythmWrites({ bed: null, wake: null, field: "bed", next: "22:10" }), [
    { day: "yesterday", field: "sleepTime", time: "22:10" },
  ]);
});

test("le lever s'écrit aujourd'hui, et une heure inchangée ne réécrit rien", () => {
  assert.deepEqual(rhythmWrites({ bed: "23:40", wake: null, field: "wake", next: "07:15" }), [
    { day: "today", field: "wakeTime", time: "07:15" },
  ]);
  assert.deepEqual(rhythmWrites({ bed: "23:40", wake: "07:15", field: "wake", next: "07:15" }), []);
  assert.deepEqual(rhythmWrites({ bed: "23:40", wake: "07:15", field: "bed", next: null }), [
    { day: "yesterday", field: "sleepTime", time: null },
  ]);
});

test("sans lever, le dernier coucher connu reste lisible", () => {
  const bounds = nightBounds(at("2026-12-03T22:40:00.000Z"), null, null);
  assert.equal(bounds.bed?.toISOString(), "2026-12-03T22:40:00.000Z");
  assert.equal(bounds.wake, null);
});
