import {
  isActionType,
  isComparisonOperator,
  isEvaluationType,
  isRuleMetric,
  isScoreMetric,
  type ActionType,
  type ComparisonOperator,
  type EvaluationType,
  type RuleMetric,
} from "@/lib/rule-model";

export type RuleFormValues = {
  name: string;
  description: string;
  isActive: boolean;
  evaluationType: EvaluationType;
  metric: RuleMetric;
  operator: ComparisonOperator;
  threshold: string;
  windowDays: string;
  actionType: ActionType;
  minutes: string;
  slotDuration: string;
  title: string;
};

export type RuleDraft = {
  name: string;
  description: string;
  isActive: boolean;
  evaluationType: EvaluationType;
  metric: RuleMetric;
  operator: ComparisonOperator;
  threshold: number;
  windowDays: number;
  actionType: ActionType;
  actionParams: Record<string, string | number>;
};

export const emptyRuleForm: RuleFormValues = {
  name: "",
  description: "",
  isActive: true,
  evaluationType: "INSTANT",
  metric: "ENERGY",
  operator: "LT",
  threshold: "4",
  windowDays: "1",
  actionType: "NOTIFY_ONLY",
  minutes: "60",
  slotDuration: "60",
  title: "",
};

function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function readWhole(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (value < min || value > max) return null;
  return value;
}

export function formValuesFromRule(rule: {
  name: string;
  description: string;
  isActive: boolean;
  evaluationType: EvaluationType;
  metric: RuleMetric;
  operator: ComparisonOperator;
  threshold: number;
  windowDays: number;
  actionType: ActionType;
  actionParams: unknown;
}): RuleFormValues {
  const params =
    rule.actionParams && typeof rule.actionParams === "object"
      ? (rule.actionParams as Record<string, unknown>)
      : {};
  const delta = typeof params.deltaMinutes === "number" ? Math.abs(params.deltaMinutes) : 60;
  const duration = typeof params.slotDuration === "number" ? params.slotDuration : 60;
  const title = typeof params.title === "string" ? params.title : "";
  return {
    name: rule.name,
    description: rule.description,
    isActive: rule.isActive,
    evaluationType: rule.evaluationType,
    metric: rule.metric,
    operator: rule.operator,
    threshold: String(rule.threshold),
    windowDays: String(rule.windowDays),
    actionType: rule.actionType,
    minutes: String(delta),
    slotDuration: String(duration),
    title,
  };
}

export function parseRuleForm(input: RuleFormValues): { error: string } | { data: RuleDraft } {
  const name = cleanText(input.name);
  const description = input.description.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Indiquez un nom." };
  if (name.length > 80) return { error: "Le nom tient en 80 caractères." };
  if (!description) return { error: "Indiquez ce que la règle surveille." };
  if (description.length > 500) return { error: "La description tient en 500 caractères." };
  if (!isEvaluationType(input.evaluationType)) return { error: "Ce mode de lecture n'existe pas." };
  if (!isRuleMetric(input.metric)) return { error: "Cet indicateur n'existe pas." };
  if (!isComparisonOperator(input.operator)) return { error: "Cette comparaison n'existe pas." };
  if (!isActionType(input.actionType)) return { error: "Cette action n'existe pas." };

  const thresholdText = input.threshold.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(thresholdText)) return { error: "Le seuil est illisible." };
  const threshold = Number(thresholdText);
  if (threshold > 100000) return { error: "Le seuil est trop grand." };

  const instantScore = input.evaluationType === "INSTANT" && isScoreMetric(input.metric);
  const windowDays = instantScore ? 1 : readWhole(input.windowDays, 1, 30);
  if (windowDays == null) return { error: "Les jours vont de 1 à 30." };

  let actionParams: Record<string, string | number> = {};
  if (input.actionType === "REDUCE_WORK" || input.actionType === "INCREASE_WORK") {
    const minutes = readWhole(input.minutes, 1, 720);
    if (minutes == null) return { error: "Les minutes d'action vont de 1 à 720." };
    actionParams = {
      deltaMinutes: input.actionType === "REDUCE_WORK" ? -minutes : minutes,
    };
  } else if (input.actionType === "ADD_SOCIAL_SLOT" || input.actionType === "ADD_CALM_SLOT") {
    const slotDuration = readWhole(input.slotDuration, 15, 240);
    const title = cleanText(input.title);
    if (slotDuration == null) return { error: "La durée du créneau va de 15 à 240 minutes." };
    if (!title) return { error: "Indiquez le titre du créneau." };
    if (title.length > 80) return { error: "Le titre du créneau tient en 80 caractères." };
    actionParams = { slotDuration, title };
  }

  return {
    data: {
      name,
      description,
      isActive: input.isActive,
      evaluationType: input.evaluationType,
      metric: input.metric,
      operator: input.operator,
      threshold,
      windowDays,
      actionType: input.actionType,
      actionParams,
    },
  };
}
