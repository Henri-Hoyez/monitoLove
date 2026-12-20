import assert from "node:assert/strict";
import { test } from "node:test";
import { axisDomain, defaultAxes, listDailyMetrics, metricValue } from "./landmarks";
import type { HistoryPoint } from "./history-types";

function point(partial: Partial<HistoryPoint> & Pick<HistoryPoint, "date" | "label">): HistoryPoint {
  return {
    energy: null,
    mental: null,
    physical: null,
    sleep: null,
    mood: null,
    moods: [],
    activities: [],
    answers: [],
    ideationCount: 0,
    ideationPeak: null,
    momentCount: 0,
    momentPeak: null,
    capacity: null,
    capacityToday: null,
    capacityYesterday: null,
    wake: null,
    sleepTime: null,
    notes: null,
    emotions: [],
    ...partial,
  };
}

test("deux axes proposent une activité et une question chiffrée", () => {
  const points = [
    point({
      date: "2026-12-03",
      label: "3 déc.",
      energy: 4,
      activities: [{ name: "travail", minutes: 135, category: "COST" }],
    }),
    point({
      date: "2026-12-04",
      label: "4 déc.",
      activities: [
        { name: "travail", minutes: 240, category: "COST" },
        { name: "amis", minutes: 60, category: "SUPPORT" },
      ],
      answers: [
        { label: "Anxio", value: "0" },
        { label: "Traitement", value: "oui" },
      ],
    }),
  ];
  const metrics = listDailyMetrics(points);
  const axes = defaultAxes(metrics, points);
  assert.deepEqual(
    metrics.map((metric) => metric.name),
    ["Énergie", "amis", "travail", "Anxio"],
  );
  assert.equal(metrics.find((metric) => metric.name === "travail")?.detail, "Qui coûtent");
  assert.equal(axes.left, "activity:travail");
  assert.equal(axes.right, "answer:Anxio");
  assert.equal(metricValue(points[0]!, axes.left), 135);
  assert.equal(metricValue(points[1]!, axes.left), 240);
  assert.equal(metricValue(points[0]!, "activity:amis"), 0);
  assert.equal(metricValue(points[0]!, axes.right), null);
  assert.equal(metricValue(points[1]!, axes.right), 0);
  assert.equal(metricValue(points[0]!, "score:energy"), 4);
  assert.equal(metricValue(points[1]!, "score:energy"), null);
  assert.deepEqual(axisDomain([135, 240]), [0, 240]);
});

test("la puissance d'une idée se lit de 1 à 10", () => {
  const points = [
    point({ date: "2026-12-04", label: "4 déc.", ideationCount: 2, ideationPeak: 8 }),
    point({ date: "2026-12-03", label: "3 déc." }),
  ];
  const metrics = listDailyMetrics(points);
  assert.equal(metrics.find((metric) => metric.id === "event:ideation")?.detail, "puissance");
  assert.equal(metricValue(points[0]!, "event:ideation"), 8);
  assert.equal(metricValue(points[1]!, "event:ideation"), null);
});

test("la puissance d'un moment important se lit de 1 à 10", () => {
  const points = [
    point({ date: "2026-12-04", label: "4 déc.", momentCount: 2, momentPeak: 4 }),
    point({ date: "2026-12-03", label: "3 déc." }),
  ];
  const metrics = listDailyMetrics(points);
  assert.equal(metrics.find((metric) => metric.id === "event:moment")?.detail, "puissance");
  assert.equal(metricValue(points[0]!, "event:moment"), 4);
  assert.equal(metricValue(points[1]!, "event:moment"), null);
});
