import "server-only";

import type { EnergySource } from "@/generated/prisma/client";
import { addCivilDays, civilDate, zonedLocalToDate } from "@/lib/civil-time";
import { builtinScoreField, isCheckinBuiltin } from "@/lib/checkin";
import {
  carryEnergyLevels,
  DEFAULT_IDEATION_POINTS,
  DEFAULT_MOMENT_POINTS,
  ENERGY_BASELINE,
  defaultActivityPoints,
  defaultCheckinPoints,
  energyHint,
  energyLevel,
  type EnergyFactor,
  type EnergyKind,
  type EnergyLine,
  type EnergyReading,
  type EnergySetting,
} from "@/lib/energy";
import { getPrisma } from "@/lib/prisma";

const EVENT_ROWS = [
  {
    source: "IDEATION" as const,
    sourceKey: "ideation",
    label: "Idée suicidaire",
    points: DEFAULT_IDEATION_POINTS,
  },
  {
    source: "MOMENT" as const,
    sourceKey: "moment",
    label: "Moment important",
    points: DEFAULT_MOMENT_POINTS,
  },
];

function kindForCheckin(kind: "SCALE" | "BOOLEAN" | "COUNTER"): EnergyKind {
  if (kind === "BOOLEAN") return "boolean";
  if (kind === "COUNTER") return "counter";
  return "scale";
}

export async function ensureEnergyWeights(userId: string): Promise<void> {
  const prisma = getPrisma();
  const [existing, metrics, activities] = await Promise.all([
    prisma.energyWeight.findMany({
      where: { userId },
      select: { source: true, sourceKey: true },
    }),
    prisma.checkinMetric.findMany({
      where: { userId, enabled: true },
      select: { id: true, kind: true, builtin: true },
    }),
    prisma.activity.findMany({
      where: { userId },
      select: { id: true, category: true },
    }),
  ]);
  const have = new Set(existing.map((row) => `${row.source}:${row.sourceKey}`));
  const missing: Array<{ userId: string; source: EnergySource; sourceKey: string; points: number }> = [];
  for (const metric of metrics) {
    const key = `CHECKIN:${metric.id}`;
    if (have.has(key)) continue;
    missing.push({
      userId,
      source: "CHECKIN",
      sourceKey: metric.id,
      points: defaultCheckinPoints(metric),
    });
  }
  for (const event of EVENT_ROWS) {
    const key = `${event.source}:${event.sourceKey}`;
    if (have.has(key)) continue;
    missing.push({ userId, source: event.source, sourceKey: event.sourceKey, points: event.points });
  }
  for (const activity of activities) {
    const key = `ACTIVITY:${activity.id}`;
    if (have.has(key)) continue;
    missing.push({
      userId,
      source: "ACTIVITY",
      sourceKey: activity.id,
      points: defaultActivityPoints(activity.category),
    });
  }
  if (missing.length === 0) return;
  await prisma.energyWeight.createMany({ data: missing, skipDuplicates: true });
}

export async function listEnergySettings(userId: string): Promise<EnergySetting[]> {
  await ensureEnergyWeights(userId);
  const prisma = getPrisma();
  const [weights, metrics, activities] = await Promise.all([
    prisma.energyWeight.findMany({ where: { userId } }),
    prisma.checkinMetric.findMany({
      where: { userId, enabled: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, label: true, kind: true },
    }),
    prisma.activity.findMany({
      where: { userId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, category: true, framed: true, calendarMaxMinutes: true },
    }),
  ]);
  const points = new Map(weights.map((row) => [`${row.source}:${row.sourceKey}`, row.points]));
  const settings: EnergySetting[] = [];
  for (const metric of metrics) {
    const stored = points.get(`CHECKIN:${metric.id}`);
    if (stored == null) continue;
    settings.push({
      source: "CHECKIN",
      sourceKey: metric.id,
      label: metric.label,
      hint: energyHint(kindForCheckin(metric.kind)),
      points: stored,
      group: "Check-in",
      calendar: null,
    });
  }
  for (const event of EVENT_ROWS) {
    const stored = points.get(`${event.source}:${event.sourceKey}`);
    settings.push({
      source: event.source,
      sourceKey: event.sourceKey,
      label: event.label,
      hint: energyHint("event"),
      points: stored ?? event.points,
      group: "Événements",
      calendar: null,
    });
  }
  for (const activity of activities) {
    const stored = points.get(`ACTIVITY:${activity.id}`);
    if (stored == null) continue;
    settings.push({
      source: "ACTIVITY",
      sourceKey: activity.id,
      label: activity.name,
      hint: energyHint("hours"),
      points: stored,
      group: "Activités",
      calendar: {
        category: activity.category,
        framed: activity.framed,
        maxMinutes: activity.calendarMaxMinutes,
      },
    });
  }
  return settings;
}

const EMPTY_READING: EnergyReading = { level: ENERGY_BASELINE, today: ENERGY_BASELINE, yesterday: null, lines: [] };

function daySpan(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addCivilDays(date, 1)) dates.push(date);
  return dates;
}

async function journalOrigin(userId: string, timeZone: string): Promise<string | null> {
  const prisma = getPrisma();
  const [log, entry, answer, event] = await Promise.all([
    prisma.dailyLog.findFirst({ where: { userId }, orderBy: { date: "asc" }, select: { date: true } }),
    prisma.activityEntry.findFirst({ where: { userId }, orderBy: { date: "asc" }, select: { date: true } }),
    prisma.checkinAnswer.findFirst({ where: { userId }, orderBy: { date: "asc" }, select: { date: true } }),
    prisma.timestampedEvent.findFirst({
      where: { userId },
      orderBy: { occurredAt: "asc" },
      select: { occurredAt: true },
    }),
  ]);
  const dates = [log?.date, entry?.date, answer?.date, event ? civilDate(timeZone, event.occurredAt) : null].filter(
    (date): date is string => date != null,
  );
  dates.sort();
  return dates[0] ?? null;
}

export async function loadEnergyReadings(
  userId: string,
  timeZone: string,
  dates: string[],
): Promise<Map<string, EnergyReading>> {
  const readings = new Map<string, EnergyReading>();
  if (dates.length === 0) return readings;
  await ensureEnergyWeights(userId);
  const sorted = [...dates].sort();
  const first = sorted[0] ?? dates[0];
  const last = sorted[sorted.length - 1] ?? first;
  if (!first || !last) return readings;
  const origin = await journalOrigin(userId, timeZone);
  const from = origin != null && origin < first ? origin : first;
  const start = zonedLocalToDate(`${from}T00:00`, timeZone);
  const end = new Date(zonedLocalToDate(`${last}T23:59`, timeZone).getTime() + 59_999);
  const prisma = getPrisma();
  const [weights, metrics, activities, logs, answers, entries, events] = await Promise.all([
    prisma.energyWeight.findMany({ where: { userId } }),
    prisma.checkinMetric.findMany({
      where: { userId, enabled: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, label: true, kind: true, builtin: true },
    }),
    prisma.activity.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: from, lte: last } },
      select: { date: true, energyLevel: true, mentalState: true, physicalState: true, sleepQuality: true },
    }),
    prisma.checkinAnswer.findMany({
      where: { userId, date: { gte: from, lte: last } },
      select: { date: true, metricId: true, scaleValue: true, boolValue: true },
    }),
    prisma.activityEntry.findMany({
      where: { userId, date: { gte: from, lte: last } },
      select: { date: true, activityId: true, minutes: true },
    }),
    prisma.timestampedEvent.findMany({
      where: {
        userId,
        occurredAt: { gte: start, lte: end },
        type: { in: ["SUICIDAL_IDEATION", "IMPORTANT_MOMENT"] },
      },
      select: { type: true, intensity: true, occurredAt: true },
    }),
  ]);
  const points = new Map(weights.map((row) => [`${row.source}:${row.sourceKey}`, row.points]));
  const logsByDate = new Map(logs.map((log) => [log.date, log]));
  const answersByDate = new Map<string, Map<string, { scaleValue: number | null; boolValue: boolean | null }>>();
  for (const answer of answers) {
    const day = answersByDate.get(answer.date) ?? new Map();
    day.set(answer.metricId, answer);
    answersByDate.set(answer.date, day);
  }
  const minutesByDate = new Map<string, Map<string, number>>();
  for (const entry of entries) {
    const day = minutesByDate.get(entry.date) ?? new Map();
    day.set(entry.activityId, entry.minutes);
    minutesByDate.set(entry.date, day);
  }
  const powersByDate = new Map<string, { ideation: number[]; moment: number[] }>();
  for (const event of events) {
    const date = civilDate(timeZone, event.occurredAt);
    const day = powersByDate.get(date) ?? { ideation: [], moment: [] };
    if (event.type === "SUICIDAL_IDEATION") day.ideation.push(event.intensity ?? Number.NaN);
    if (event.type === "IMPORTANT_MOMENT") day.moment.push(event.intensity ?? Number.NaN);
    powersByDate.set(date, day);
  }

  const rawByDate = new Map<string, { level: number; lines: EnergyLine[] }>();
  for (const date of daySpan(from, last)) {
    const log = logsByDate.get(date);
    const dayAnswers = answersByDate.get(date);
    const dayMinutes = minutesByDate.get(date);
    const dayPowers = powersByDate.get(date);
    const factors: EnergyFactor[] = [];
    for (const metric of metrics) {
      const weight = points.get(`CHECKIN:${metric.id}`);
      if (weight == null) continue;
      const kind = kindForCheckin(metric.kind);
      let value: number | null = null;
      if (metric.builtin && isCheckinBuiltin(metric.builtin)) {
        value = log?.[builtinScoreField(metric.builtin)] ?? null;
      } else if (kind === "boolean") {
        const bool = dayAnswers?.get(metric.id)?.boolValue;
        value = bool == null ? null : bool ? 1 : 0;
      } else {
        value = dayAnswers?.get(metric.id)?.scaleValue ?? null;
      }
      factors.push({ label: metric.label, kind, points: weight, value });
    }
    for (const event of EVENT_ROWS) {
      const powers = (event.source === "IDEATION" ? dayPowers?.ideation : dayPowers?.moment) ?? [];
      const known = powers.filter((power) => Number.isFinite(power));
      factors.push({
        label: event.label,
        kind: "event",
        points: points.get(`${event.source}:${event.sourceKey}`) ?? event.points,
        value: known.length === 0 ? null : known.reduce((sum, power) => sum + power, 0),
      });
    }
    for (const activity of activities) {
      const minutes = dayMinutes?.get(activity.id);
      if (minutes == null || minutes <= 0) continue;
      const weight = points.get(`ACTIVITY:${activity.id}`);
      if (weight == null) continue;
      factors.push({ label: activity.name, kind: "hours", points: weight, value: minutes / 60 });
    }
    rawByDate.set(date, energyLevel(factors));
  }

  const chainStart = origin != null && origin <= last ? origin : null;
  const span = chainStart == null ? [] : daySpan(chainStart, last);
  const chain = carryEnergyLevels(span.map((date) => rawByDate.get(date)?.level ?? ENERGY_BASELINE));
  const carried = new Map(span.map((date, index) => [date, chain[index]]));
  for (const date of dates) {
    const day = carried.get(date);
    const computed = rawByDate.get(date);
    if (!day) {
      if (chainStart != null && date < chainStart) continue;
      readings.set(date, { ...EMPTY_READING, lines: computed?.lines ?? [] });
      continue;
    }
    readings.set(date, {
      level: day.level,
      today: day.today,
      yesterday: day.yesterday,
      lines: computed?.lines ?? [],
    });
  }
  return readings;
}

export async function loadTodayEnergy(
  userId: string,
  timeZone: string,
  date = civilDate(timeZone),
): Promise<EnergyReading> {
  const readings = await loadEnergyReadings(userId, timeZone, [date]);
  return readings.get(date) ?? EMPTY_READING;
}
