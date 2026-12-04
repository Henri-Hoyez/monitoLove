import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyRuleForm, parseRuleForm } from "./rule-form";

describe("parseRuleForm", () => {
  it("stores a reduction as negative minutes", () => {
    const parsed = parseRuleForm({
      ...emptyRuleForm,
      name: "Alléger",
      description: "Moins de travail après plusieurs jours bas.",
      actionType: "REDUCE_WORK",
      minutes: "45",
    });
    assert.equal("data" in parsed, true);
    if ("data" in parsed) {
      assert.deepEqual(parsed.data.actionParams, { deltaMinutes: -45 });
    }
  });

  it("forces a single day for an instant score", () => {
    const parsed = parseRuleForm({
      ...emptyRuleForm,
      name: "Énergie du jour",
      description: "Lire l'énergie d'aujourd'hui.",
      windowDays: "9",
    });
    assert.equal("data" in parsed, true);
    if ("data" in parsed) assert.equal(parsed.data.windowDays, 1);
  });

  it("asks for a slot title", () => {
    const parsed = parseRuleForm({
      ...emptyRuleForm,
      name: "Proche",
      description: "Prévoir un temps avec quelqu'un.",
      actionType: "ADD_SOCIAL_SLOT",
      title: " ",
    });
    assert.deepEqual(parsed, { error: "Indiquez le titre du créneau." });
  });
});
