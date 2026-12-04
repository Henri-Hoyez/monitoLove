import assert from "node:assert/strict";
import test from "node:test";
import { addedMinutes } from "@/lib/shortcut-minutes";

test("une pression ajoute les minutes du jour", () => {
  assert.deepEqual(addedMinutes(null, 5), { minutes: 5, applied: 5 });
  assert.deepEqual(addedMinutes(10, 5), { minutes: 15, applied: 5 });
});

test("la journée ne dépasse pas 1440 minutes", () => {
  assert.deepEqual(addedMinutes(1438, 5), { minutes: 1440, applied: 2 });
  assert.deepEqual(addedMinutes(1440, 5), { minutes: 1440, applied: 0 });
});

test("un raccourci refuse une durée hors limite", () => {
  assert.deepEqual(addedMinutes(0, 0), { error: "Les minutes vont de 1 à 180." });
  assert.deepEqual(addedMinutes(0, 181), { error: "Les minutes vont de 1 à 180." });
});
