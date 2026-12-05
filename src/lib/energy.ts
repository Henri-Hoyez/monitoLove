import type { ActivityCategory } from "@/lib/activity-types";

export const ENERGY_BASELINE = 100;
export const ENERGY_POINTS_MIN = -80;
export const ENERGY_POINTS_MAX = 80;

export type EnergyKind = "scale" | "boolean" | "counter" | "event" | "hours";

export type EnergySourceName = "CHECKIN" | "IDEATION" | "MOMENT" | "ACTIVITY";

export type ActivityCalendarSetting = {
  category: ActivityCategory;
  framed: boolean;
  maxMinutes: number | null;
};

export type EnergySetting = {
  source: EnergySourceName;
  sourceKey: string;
  label: string;
  hint: string;
  points: number;
  group: "Check-in" | "Événements" | "Activités";
  calendar: ActivityCalendarSetting | null;
};

export type EnergyFactor = {
  label: string;
  kind: EnergyKind;
  points: number;
  value: number | null;
};

export type EnergyLine = {
  label: string;
  effect: number;
};

export type EnergyReading = {
  level: number;
  today: number;
  yesterday: number | null;
  lines: EnergyLine[];
};

export function defaultCheckinPoints(input: {
  kind: "SCALE" | "BOOLEAN" | "COUNTER";
  builtin: string | null;
}): number {
  if (input.builtin === "ENERGY" || input.builtin === "MENTAL") return 16;
  if (input.builtin === "PHYSICAL" || input.builtin === "SLEEP") return 10;
  if (input.kind === "BOOLEAN") return 6;
  if (input.kind === "COUNTER") return -8;
  return 8;
}

export function defaultActivityPoints(category: ActivityCategory): number {
  if (category === "COST") return -4;
  return 8;
}

export const DEFAULT_IDEATION_POINTS = -50;
export const DEFAULT_MOMENT_POINTS = -20;

export function energyHint(kind: EnergyKind): string {
  if (kind === "scale") return "Points à 10. À 1, c'est l'inverse. Le milieu de l'échelle ne pèse presque pas.";
  if (kind === "boolean") return "Points pour oui. Non fait l'inverse.";
  if (kind === "counter") return "Points pour 10 unités. Au-delà, le plein effet.";
  if (kind === "event") return "Points à la puissance 10. Chaque événement de la journée s'ajoute.";
  return "Points par heure.";
}

export function formatEnergyEffect(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "0";
}

export function energyEffect(kind: EnergyKind, points: number, value: number): number {
  let effect: number;
  if (kind === "scale") effect = (points * (value - 5.5)) / 4.5;
  else if (kind === "boolean") effect = value === 0 ? -points : points;
  else if (kind === "counter") effect = (points * Math.min(Math.max(value, 0), 10)) / 10;
  else if (kind === "event") effect = (points * value) / 10;
  else effect = points * value;
  return Object.is(effect, -0) ? 0 : effect;
}

export function energyLevel(factors: EnergyFactor[]): { level: number; lines: EnergyLine[] } {
  const lines: EnergyLine[] = [];
  for (const factor of factors) {
    if (factor.value == null || !Number.isFinite(factor.value)) continue;
    const shown = Math.round(energyEffect(factor.kind, factor.points, factor.value));
    if (shown === 0) continue;
    lines.push({ label: factor.label, effect: shown });
  }
  const raw = ENERGY_BASELINE + lines.reduce((sum, line) => sum + line.effect, 0);
  return { level: Math.min(100, Math.max(0, raw)), lines };
}

export function blendDayEnergy(yesterday: number | null, today: number): number {
  if (yesterday == null || !Number.isFinite(yesterday)) return today;
  const average = Math.round((yesterday + today) / 2);
  return Math.min(100, Math.max(0, average));
}

export function carryEnergyLevels(rawLevels: number[]): Array<{
  level: number;
  today: number;
  yesterday: number | null;
}> {
  let carried: number | null = null;
  return rawLevels.map((today) => {
    const level = blendDayEnergy(carried, today);
    const reading = { level, today, yesterday: carried };
    carried = level;
    return reading;
  });
}
