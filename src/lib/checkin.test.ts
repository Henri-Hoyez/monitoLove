import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkinAnswered,
  checkinIncomplete,
  cleanCheckinLabel,
  formatCheckinAnswer,
  parseCheckinKind,
  stepCheckinCount,
} from "./checkin";

test("une question de check-in a un nom court et unique", () => {
  assert.deepEqual(cleanCheckinLabel("  Traitement  "), { label: "Traitement", nameKey: "traitement" });
  assert.deepEqual(cleanCheckinLabel("État  psychique"), { label: "État psychique", nameKey: "état psychique" });
  assert.equal("error" in cleanCheckinLabel("   "), true);
  assert.equal("error" in cleanCheckinLabel("a".repeat(41)), true);
  assert.equal(parseCheckinKind("BOOLEAN"), "BOOLEAN");
  assert.equal(parseCheckinKind("COUNTER"), "COUNTER");
  assert.equal(parseCheckinKind("texte"), null);
});

test("une réponse se lit oui, non, ou une note", () => {
  assert.equal(formatCheckinAnswer("BOOLEAN", null, true), "oui");
  assert.equal(formatCheckinAnswer("BOOLEAN", null, false), "non");
  assert.equal(formatCheckinAnswer("BOOLEAN", null, null), null);
  assert.equal(formatCheckinAnswer("SCALE", 4, null), "4");
  assert.equal(formatCheckinAnswer("COUNTER", 0, null), "0");
  assert.equal(formatCheckinAnswer("COUNTER", null, null), null);
  assert.equal(stepCheckinCount(null, 1), 1);
  assert.equal(stepCheckinCount(null, -1), 0);
  assert.equal(stepCheckinCount(0, -1), null);
  assert.equal(stepCheckinCount(99, 1), null);
  assert.equal(stepCheckinCount(2, -1), 1);
  assert.equal(
    checkinAnswered({ kind: "COUNTER", builtin: null, scale: 0, bool: null, builtinScore: null }),
    true,
  );
  assert.equal(
    checkinAnswered({ kind: "SCALE", builtin: "ENERGY", scale: null, bool: null, builtinScore: 4 }),
    true,
  );
  assert.equal(
    checkinAnswered({ kind: "BOOLEAN", builtin: null, scale: null, bool: null, builtinScore: null }),
    false,
  );
});

test("le rappel attend chaque question affichée", () => {
  assert.equal(checkinIncomplete([]), false);
  assert.equal(checkinIncomplete([true, true]), false);
  assert.equal(checkinIncomplete([true, false]), true);
});
