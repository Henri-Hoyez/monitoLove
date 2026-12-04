import type { ActionType, ComparisonOperator, EvaluationType, RuleMetric } from "@/lib/rule-model";
import { isScoreMetric } from "@/lib/rule-model";
import type { Observation } from "@/lib/rules-engine";

export const EVALUATION_LABELS: Record<EvaluationType, string> = {
  INSTANT: "Instantané",
  TREND_CONSECUTIVE: "Jours consécutifs",
  TREND_AVERAGE: "Moyenne",
};

export const METRIC_LABELS: Record<RuleMetric, string> = {
  SUICIDAL_IDEATION: "Idée suicidaire",
  ENERGY: "Énergie",
  MENTAL_STATE: "État psychique",
  SLEEP_QUALITY: "Qualité du sommeil",
  WORK_MINUTES: "Minutes de travail",
};

export const OPERATOR_LABELS: Record<ComparisonOperator, string> = {
  LT: "Sous",
  LTE: "Jusqu'à",
  GT: "Au-dessus de",
  GTE: "À partir de",
  EQ: "Exactement",
  EXISTS: "Au moins",
};

export const ACTION_LABELS: Record<ActionType, string> = {
  REDUCE_WORK: "Alléger le travail",
  INCREASE_WORK: "Augmenter le travail",
  ADD_SOCIAL_SLOT: "Ajouter un temps avec quelqu'un",
  ADD_CALM_SLOT: "Ajouter un temps calme",
  NOTIFY_ONLY: "Le noter seulement",
};

export function formatQuantity(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const [whole, fraction] = rounded.toFixed(1).split(".");
  if (fraction === "0") return whole ?? "0";
  return `${whole},${fraction}`;
}

function condition(metric: RuleMetric, operator: ComparisonOperator, threshold: number): string {
  const quantity = formatQuantity(threshold);
  if (metric === "SUICIDAL_IDEATION") {
    const noun = threshold > 1 ? "idées suicidaires" : "idée suicidaire";
    if (operator === "LT") return `moins de ${quantity} ${noun}`;
    if (operator === "LTE") return `au plus ${quantity} ${noun}`;
    if (operator === "GT") return `plus de ${quantity} ${noun}`;
    if (operator === "EQ") return `exactement ${quantity} ${noun}`;
    return `au moins ${quantity} ${noun}`;
  }
  const subject =
    metric === "ENERGY"
      ? "l'énergie"
      : metric === "MENTAL_STATE"
        ? "l'état psychique"
        : metric === "SLEEP_QUALITY"
          ? "le sommeil"
          : "les minutes de travail";
  const how =
    operator === "LT"
      ? "sous"
      : operator === "LTE"
        ? "jusqu'à"
        : operator === "GT"
          ? "au-dessus de"
          : operator === "EQ"
            ? "exactement"
            : "à partir de";
  return `${subject} ${how} ${quantity}`;
}

export function describeRule(rule: {
  evaluationType: EvaluationType;
  metric: RuleMetric;
  operator: ComparisonOperator;
  threshold: number;
  windowDays: number;
}): string {
  const text = condition(rule.metric, rule.operator, rule.threshold);
  if (rule.evaluationType === "TREND_AVERAGE") {
    return `Moyenne sur ${rule.windowDays} jours, ${text}.`;
  }
  if (rule.evaluationType === "TREND_CONSECUTIVE") {
    return `${text}, ${rule.windowDays} jours de suite.`;
  }
  if (rule.windowDays > 1 && !isScoreMetric(rule.metric)) {
    return `Sur ${rule.windowDays} jours, ${text}.`;
  }
  return `Aujourd'hui, ${text}.`;
}

export function describeAction(actionType: ActionType, params: unknown): string {
  const record = params && typeof params === "object" ? (params as Record<string, unknown>) : {};
  const minutes = typeof record.deltaMinutes === "number" ? Math.abs(record.deltaMinutes) : null;
  const duration = typeof record.slotDuration === "number" ? record.slotDuration : null;
  const title = typeof record.title === "string" ? record.title : "";
  if (actionType === "REDUCE_WORK" && minutes != null) {
    return `Prévoir ${formatQuantity(minutes)} min de travail en moins.`;
  }
  if (actionType === "INCREASE_WORK" && minutes != null) {
    return `Prévoir ${formatQuantity(minutes)} min de travail en plus.`;
  }
  if (actionType === "ADD_SOCIAL_SLOT" && duration != null && title) {
    return `Prévoir « ${title} », ${formatQuantity(duration)} min.`;
  }
  if (actionType === "ADD_CALM_SLOT" && duration != null && title) {
    return `Prévoir un temps calme « ${title} », ${formatQuantity(duration)} min.`;
  }
  if (actionType === "NOTIFY_ONLY") return "Le noter seulement.";
  return "Action à préciser.";
}

export function describeObservation(observation: Observation): string {
  switch (observation.kind) {
    case "paused":
      return "En pause.";
    case "missing":
      return "Il manque des jours pour conclure.";
    case "value":
      return `Observé : ${formatQuantity(observation.value)}.`;
    case "average":
      return `Moyenne observée : ${formatQuantity(observation.value)}.`;
    case "streak":
      if (observation.hit === observation.days) {
        return observation.days > 1
          ? `Les ${observation.days} jours remplissent la condition.`
          : "La journée remplit la condition.";
      }
      if (observation.hit === 0) {
        return `Aucun des ${observation.days} jours ne remplit la condition.`;
      }
      return observation.hit > 1
        ? `${observation.hit} jours sur ${observation.days} remplissent la condition.`
        : `${observation.hit} jour sur ${observation.days} remplit la condition.`;
  }
}
