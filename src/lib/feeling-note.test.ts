import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanFeelingContext, feelingLine, parseFeelingLine } from "./feeling-note";

test("un texte court vide reste facultatif, un texte trop long est refusé", () => {
  assert.deepEqual(cleanFeelingContext("  "), { context: null });
  assert.deepEqual(cleanFeelingContext("  un appel  "), { context: "un appel" });
  assert.deepEqual(cleanFeelingContext("a".repeat(81)), { error: "80 caractères au plus." });
});

test("la ligne d'historique garde l'heure, le mot et le texte court", () => {
  assert.equal(feelingLine("09:05", "Joie", "un appel"), "09:05 Joie · un appel");
  assert.deepEqual(parseFeelingLine("09:05 Joie · un appel"), {
    time: "09:05",
    label: "Joie",
    context: "un appel",
  });
  assert.deepEqual(parseFeelingLine("09:05 Joie"), {
    time: "09:05",
    label: "Joie",
    context: "",
  });
});
