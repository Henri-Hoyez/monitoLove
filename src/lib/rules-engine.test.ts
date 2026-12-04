import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DayFacts, RuleDefinition } from "./rule-model";
import { describeAction, describeObservation, describeRule } from "./rule-copy";
import { evaluateRules, workMinutesFromSources } from "./rules-engine";

function day(date: string, patch: Partial<DayFacts> = {}): DayFacts {
  return {
    date,
    energy: null,
    mental: null,
    sleep: null,
    workMinutes: null,
    ideationCount: 0,
    ...patch,
  };
}

function rule(patch: Partial<RuleDefinition> & Pick<RuleDefinition, "id">): RuleDefinition {
  return {
    isActive: true,
    evaluationType: "INSTANT",
    metric: "ENERGY",
    operator: "LT",
    threshold: 4,
    windowDays: 1,
    ...patch,
  };
}

const today = "2026-12-03";

describe("evaluateRules", () => {
  it("matches an ideation recorded today", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "ideation",
          metric: "SUICIDAL_IDEATION",
          operator: "EXISTS",
          threshold: 1,
        }),
      ],
      days: [day(today, { ideationCount: 1 })],
    });
    assert.equal(result?.matched, true);
    assert.deepEqual(result?.observation, { kind: "value", value: 1 });
  });

  it("does not treat a day without ideation as a match", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "ideation",
          metric: "SUICIDAL_IDEATION",
          operator: "EXISTS",
          threshold: 1,
        }),
      ],
      days: [day(today)],
    });
    assert.equal(result?.matched, false);
  });

  it("ignores a paused rule", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [rule({ id: "paused", isActive: false, metric: "SUICIDAL_IDEATION", operator: "EXISTS", threshold: 1 })],
      days: [day(today, { ideationCount: 2 })],
    });
    assert.equal(result?.matched, false);
    assert.equal(result?.observation.kind, "paused");
  });

  it("matches an energy average of at least 7 over five complete days", () => {
    const dates = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", today];
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "energy",
          evaluationType: "TREND_AVERAGE",
          metric: "ENERGY",
          operator: "GTE",
          threshold: 7,
          windowDays: 5,
        }),
      ],
      days: dates.map((date, index) => day(date, { energy: index === 0 ? 7 : 8 })),
    });
    assert.equal(result?.matched, true);
    assert.equal(result?.observation.kind, "average");
  });

  it("waits when a day is missing from the average", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "energy",
          evaluationType: "TREND_AVERAGE",
          metric: "ENERGY",
          operator: "GTE",
          threshold: 7,
          windowDays: 5,
        }),
      ],
      days: [day(today, { energy: 9 })],
    });
    assert.equal(result?.matched, false);
    assert.equal(result?.observation.kind, "missing");
  });

  it("does not match an average below the threshold", () => {
    const dates = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", today];
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "energy",
          evaluationType: "TREND_AVERAGE",
          operator: "GTE",
          threshold: 7,
          windowDays: 5,
        }),
      ],
      days: dates.map((date) => day(date, { energy: 6 })),
    });
    assert.equal(result?.matched, false);
    if (result?.observation.kind === "average") assert.equal(result.observation.value, 6);
  });

  it("matches three consecutive days under the threshold", () => {
    const dates = ["2026-12-01", "2026-12-02", today];
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "streak",
          evaluationType: "TREND_CONSECUTIVE",
          operator: "LT",
          threshold: 4,
          windowDays: 3,
        }),
      ],
      days: dates.map((date) => day(date, { energy: 3 })),
    });
    assert.equal(result?.matched, true);
    assert.deepEqual(result?.observation, { kind: "streak", hit: 3, days: 3 });
  });

  it("stops a streak when the middle day does not qualify", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "streak",
          evaluationType: "TREND_CONSECUTIVE",
          operator: "LT",
          threshold: 4,
          windowDays: 3,
        }),
      ],
      days: [
        day("2026-12-01", { energy: 3 }),
        day("2026-12-02", { energy: 5 }),
        day(today, { energy: 3 }),
      ],
    });
    assert.equal(result?.matched, false);
    assert.deepEqual(result?.observation, { kind: "streak", hit: 2, days: 3 });
  });

  it("reads only the requested window", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [rule({ id: "today", operator: "GTE", threshold: 7 })],
      days: [day("2026-12-02", { energy: 9 }), day(today, { energy: 3 })],
    });
    assert.equal(result?.matched, false);
    assert.deepEqual(result?.observation, { kind: "value", value: 3 });
  });

  it("does not treat a missing score as zero", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [rule({ id: "missing", operator: "LT", threshold: 4 })],
      days: [],
    });
    assert.equal(result?.matched, false);
    assert.equal(result?.observation.kind, "missing");
  });

  it("sums ideation across an instant window", () => {
    const [result] = evaluateRules({
      referenceDate: today,
      rules: [
        rule({
          id: "window",
          metric: "SUICIDAL_IDEATION",
          operator: "EXISTS",
          threshold: 2,
          windowDays: 2,
        }),
      ],
      days: [day("2026-12-02", { ideationCount: 1 }), day(today, { ideationCount: 1 })],
    });
    assert.equal(result?.matched, true);
    assert.deepEqual(result?.observation, { kind: "value", value: 2 });
  });
});

describe("work minutes", () => {
  it("prefers the cost activities when they exist", () => {
    assert.equal(workMinutesFromSources(40, 135), 40);
    assert.equal(workMinutesFromSources(0, 135), 0);
    assert.equal(workMinutesFromSources(null, 135), 135);
    assert.equal(workMinutesFromSources(null, null), null);
  });
});

describe("wording", () => {
  it("describes the two example rules", () => {
    assert.equal(
      describeRule({
        evaluationType: "INSTANT",
        metric: "SUICIDAL_IDEATION",
        operator: "EXISTS",
        threshold: 1,
        windowDays: 1,
      }),
      "Aujourd'hui, au moins 1 idée suicidaire.",
    );
    assert.equal(
      describeRule({
        evaluationType: "TREND_AVERAGE",
        metric: "ENERGY",
        operator: "GTE",
        threshold: 7,
        windowDays: 5,
      }),
      "Moyenne sur 5 jours, l'énergie à partir de 7.",
    );
    assert.equal(
      describeAction("ADD_SOCIAL_SLOT", { slotDuration: 60, title: "Voir un proche" }),
      "Prévoir « Voir un proche », 60 min.",
    );
    assert.equal(describeObservation({ kind: "missing" }), "Il manque des jours pour conclure.");
    assert.equal(describeObservation({ kind: "streak", hit: 2, days: 3 }), "2 jours sur 3 remplissent la condition.");
  });
});
