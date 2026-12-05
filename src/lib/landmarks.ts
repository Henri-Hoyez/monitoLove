import { ACTIVITY_CATEGORY_LABELS } from "@/lib/activity-types";
import type { HistoryPoint } from "@/lib/history-types";

const SCORES = [
  { id: "score:energy", name: "Énergie", field: "energy" },
  { id: "score:mental", name: "État psychique", field: "mental" },
  { id: "score:physical", name: "État physique", field: "physical" },
  { id: "score:sleep", name: "Sommeil", field: "sleep" },
] as const;

export type MetricGroup = "Notes" | "Activités" | "Questions" | "Événements";
export type MetricUnit = "note" | "min" | "nombre";

export type DailyMetric = {
  id: string;
  name: string;
  group: MetricGroup;
  unit: MetricUnit;
  detail: string | null;
};

export function landmarkNumber(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  return Number(value);
}

export function listDailyMetrics(points: HistoryPoint[]): DailyMetric[] {
  const metrics: DailyMetric[] = [];
  for (const score of SCORES) {
    if (points.some((point) => point[score.field] != null)) {
      metrics.push({ id: score.id, name: score.name, group: "Notes", unit: "note", detail: null });
    }
  }

  const activities = new Map<string, DailyMetric["detail"]>();
  for (const point of points) {
    for (const activity of point.activities) {
      activities.set(activity.name, ACTIVITY_CATEGORY_LABELS[activity.category]);
    }
  }
  for (const name of [...activities.keys()].sort((a, b) => a.localeCompare(b, "fr"))) {
    metrics.push({
      id: `activity:${encodeURIComponent(name)}`,
      name,
      group: "Activités",
      unit: "min",
      detail: activities.get(name) ?? null,
    });
  }

  const questions = new Set<string>();
  for (const point of points) {
    for (const answer of point.answers) {
      if (landmarkNumber(answer.value) != null) questions.add(answer.label);
    }
  }
  for (const name of [...questions].sort((a, b) => a.localeCompare(b, "fr"))) {
    metrics.push({
      id: `answer:${encodeURIComponent(name)}`,
      name,
      group: "Questions",
      unit: "nombre",
      detail: null,
    });
  }

  if (points.some((point) => point.ideationCount > 0)) {
    metrics.push({
      id: "event:ideation",
      name: "Idée suicidaire",
      group: "Événements",
      unit: "note",
      detail: "puissance",
    });
  }
  if (points.some((point) => point.momentCount > 0)) {
    metrics.push({
      id: "event:moment",
      name: "Moment important",
      group: "Événements",
      unit: "note",
      detail: "puissance",
    });
  }
  return metrics;
}

export function defaultAxes(metrics: DailyMetric[], points: HistoryPoint[] = []): { left: string; right: string } {
  const activities = metrics.filter((metric) => metric.group === "Activités");
  let left = activities[0]?.id ?? metrics[0]?.id ?? "";
  let best = -1;
  for (const metric of activities) {
    const total = points.reduce((sum, point) => sum + (metricValue(point, metric.id) ?? 0), 0);
    if (total > best) {
      best = total;
      left = metric.id;
    }
  }
  const question = metrics.find((metric) => metric.group === "Questions");
  const other = metrics.find((metric) => metric.id !== left);
  const right = question && question.id !== left ? question.id : (other?.id ?? left);
  return { left, right };
}

export function metricValue(point: HistoryPoint, id: string): number | null {
  const score = SCORES.find((item) => item.id === id);
  if (score) return point[score.field];
  if (id.startsWith("activity:")) {
    const name = decodeURIComponent(id.slice("activity:".length));
    return point.activities.find((activity) => activity.name === name)?.minutes ?? 0;
  }
  if (id.startsWith("answer:")) {
    const name = decodeURIComponent(id.slice("answer:".length));
    const answer = point.answers.find((item) => item.label === name);
    return answer ? landmarkNumber(answer.value) : null;
  }
  if (id === "event:ideation") return point.ideationPeak;
  if (id === "event:moment") return point.momentPeak;
  return null;
}

export function axisDomain(values: Array<number | null>): [number, number] {
  let max = 0;
  for (const value of values) {
    if (value != null && value > max) max = value;
  }
  return [0, Math.max(1, max)];
}
