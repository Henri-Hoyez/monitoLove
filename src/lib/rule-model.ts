export const EVALUATION_TYPES = ["INSTANT", "TREND_CONSECUTIVE", "TREND_AVERAGE"] as const;
export const RULE_METRICS = [
  "SUICIDAL_IDEATION",
  "ENERGY",
  "MENTAL_STATE",
  "SLEEP_QUALITY",
  "WORK_MINUTES",
] as const;
export const COMPARISON_OPERATORS = ["LT", "LTE", "GT", "GTE", "EQ", "EXISTS"] as const;
export const ACTION_TYPES = [
  "REDUCE_WORK",
  "INCREASE_WORK",
  "ADD_SOCIAL_SLOT",
  "ADD_CALM_SLOT",
  "NOTIFY_ONLY",
] as const;

export type EvaluationType = (typeof EVALUATION_TYPES)[number];
export type RuleMetric = (typeof RULE_METRICS)[number];
export type ComparisonOperator = (typeof COMPARISON_OPERATORS)[number];
export type ActionType = (typeof ACTION_TYPES)[number];

export type RuleDefinition = {
  id: string;
  isActive: boolean;
  evaluationType: EvaluationType;
  metric: RuleMetric;
  operator: ComparisonOperator;
  threshold: number;
  windowDays: number;
};

export type DayFacts = {
  date: string;
  energy: number | null;
  mental: number | null;
  sleep: number | null;
  workMinutes: number | null;
  ideationCount: number;
};

export function isEvaluationType(value: string): value is EvaluationType {
  return (EVALUATION_TYPES as readonly string[]).includes(value);
}

export function isRuleMetric(value: string): value is RuleMetric {
  return (RULE_METRICS as readonly string[]).includes(value);
}

export function isComparisonOperator(value: string): value is ComparisonOperator {
  return (COMPARISON_OPERATORS as readonly string[]).includes(value);
}

export function isActionType(value: string): value is ActionType {
  return (ACTION_TYPES as readonly string[]).includes(value);
}

export function isScoreMetric(metric: RuleMetric): boolean {
  return metric === "ENERGY" || metric === "MENTAL_STATE" || metric === "SLEEP_QUALITY";
}
