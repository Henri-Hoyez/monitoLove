import { addCivilDays, isCivilDate } from "@/lib/civil-time";
import {
  isScoreMetric,
  type ComparisonOperator,
  type DayFacts,
  type RuleDefinition,
  type RuleMetric,
} from "@/lib/rule-model";

export type Observation =
  | { kind: "paused" }
  | { kind: "missing" }
  | { kind: "value"; value: number }
  | { kind: "average"; value: number; days: number }
  | { kind: "streak"; hit: number; days: number };

export type RuleResult = {
  id: string;
  matched: boolean;
  observation: Observation;
};

function emptyDay(date: string): DayFacts {
  return {
    date,
    energy: null,
    mental: null,
    sleep: null,
    workMinutes: null,
    ideationCount: 0,
  };
}

function valueOf(day: DayFacts, metric: RuleMetric): number | null {
  switch (metric) {
    case "SUICIDAL_IDEATION":
      return day.ideationCount;
    case "ENERGY":
      return day.energy;
    case "MENTAL_STATE":
      return day.mental;
    case "SLEEP_QUALITY":
      return day.sleep;
    case "WORK_MINUTES":
      return day.workMinutes;
  }
}

function compare(operator: ComparisonOperator, value: number, threshold: number): boolean {
  switch (operator) {
    case "LT":
      return value < threshold;
    case "LTE":
      return value <= threshold;
    case "GT":
      return value > threshold;
    case "GTE":
    case "EXISTS":
      return value >= threshold;
    case "EQ":
      return Math.abs(value - threshold) < 1e-6;
  }
}

function windowDays(referenceDate: string, span: number, byDate: Map<string, DayFacts>): DayFacts[] | null {
  if (!isCivilDate(referenceDate) || !Number.isInteger(span) || span < 1 || span > 30) return null;
  const days: DayFacts[] = [];
  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const date = addCivilDays(referenceDate, -offset);
    days.push(byDate.get(date) ?? emptyDay(date));
  }
  return days;
}

function presentNumbers(days: DayFacts[], metric: RuleMetric): number[] | null {
  const values = days.map((day) => valueOf(day, metric));
  if (values.some((value) => value == null)) return null;
  return values.filter((value): value is number => value != null);
}

function evaluateOne(
  rule: RuleDefinition,
  byDate: Map<string, DayFacts>,
  referenceDate: string,
): RuleResult {
  if (!rule.isActive) return { id: rule.id, matched: false, observation: { kind: "paused" } };
  const days = windowDays(referenceDate, rule.windowDays, byDate);
  if (!days) return { id: rule.id, matched: false, observation: { kind: "missing" } };

  if (rule.evaluationType === "INSTANT") {
    if (rule.metric === "SUICIDAL_IDEATION" || rule.metric === "WORK_MINUTES") {
      const values = days.map((day) => valueOf(day, rule.metric));
      const present = values.filter((value): value is number => value != null);
      if (present.length === 0) return { id: rule.id, matched: false, observation: { kind: "missing" } };
      const total = present.reduce((sum, value) => sum + value, 0);
      return {
        id: rule.id,
        matched: compare(rule.operator, total, rule.threshold),
        observation: { kind: "value", value: total },
      };
    }
    const today = valueOf(days[days.length - 1] ?? emptyDay(referenceDate), rule.metric);
    if (today == null) return { id: rule.id, matched: false, observation: { kind: "missing" } };
    return {
      id: rule.id,
      matched: compare(rule.operator, today, rule.threshold),
      observation: { kind: "value", value: today },
    };
  }

  if (rule.evaluationType === "TREND_AVERAGE") {
    const values = presentNumbers(days, rule.metric);
    if (!values) return { id: rule.id, matched: false, observation: { kind: "missing" } };
    const average = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10000) / 10000;
    return {
      id: rule.id,
      matched: compare(rule.operator, average, rule.threshold),
      observation: { kind: "average", value: average, days: values.length },
    };
  }

  const hit = days.filter((day) => {
    const value = valueOf(day, rule.metric);
    return value != null && compare(rule.operator, value, rule.threshold);
  }).length;
  return {
    id: rule.id,
    matched: hit === days.length,
    observation: { kind: "streak", hit, days: days.length },
  };
}

export function evaluateRules(input: {
  rules: RuleDefinition[];
  days: DayFacts[];
  referenceDate: string;
}): RuleResult[] {
  const byDate = new Map(input.days.map((day) => [day.date, day]));
  return input.rules.map((rule) => evaluateOne(rule, byDate, input.referenceDate));
}

export function workMinutesFromSources(costTotal: number | null, column: number | null): number | null {
  if (costTotal != null) return costTotal;
  return column;
}

export function instantUsesReferenceDay(metric: RuleMetric): boolean {
  return isScoreMetric(metric);
}
