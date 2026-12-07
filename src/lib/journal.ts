import "server-only";
import type { TimestampedEventType } from "@/generated/prisma/client";
import {
  civilDate,
  isCivilDate,
  parseInstant,
} from "@/lib/civil-time";
import { mirrorPresetMinutes } from "@/lib/activities";
import { isMood } from "@/lib/mood";
import { getPrisma } from "@/lib/prisma";

const EVENT_TYPES = [
  "SUICIDAL_IDEATION",
  "IMPORTANT_MOMENT",
  "SPORT",
  "SOCIAL",
  "OTHER",
] as const;

export const EVENT_LABELS: Record<TimestampedEventType, string> = {
  SUICIDAL_IDEATION: "Idée suicidaire",
  IMPORTANT_MOMENT: "Moment important",
  SPORT: "Sport",
  SOCIAL: "Social",
  OTHER: "Autre",
};

type ScoreField = "energyLevel" | "mentalState" | "physicalState" | "sleepQuality";
type MinuteField = "workMinutes" | "socialMinutes" | "sportMinutes";

export type DailyPatch = Partial<
  Record<ScoreField | MinuteField, number> & { notes: string | null }
>;

function score(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10) {
    return undefined;
  }
  return value;
}

function minutes(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1440) {
    return undefined;
  }
  return value;
}

type LogWrite = {
  wakeTime?: Date | null;
  sleepTime?: Date | null;
  sleepQuality?: number | null;
  energyLevel?: number | null;
  mentalState?: number | null;
  physicalState?: number | null;
  mood?: number | null;
  workMinutes?: number | null;
  socialMinutes?: number | null;
  sportMinutes?: number | null;
  notes?: string | null;
};

async function upsertLog(userId: string, date: string, data: LogWrite) {
  return getPrisma().dailyLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, ...data },
    update: data,
  });
}

export async function setLogInstant(
  userId: string,
  date: string,
  field: "wakeTime" | "sleepTime",
  at: Date | null,
): Promise<void> {
  if (!isCivilDate(date)) throw new Error("date illisible");
  await upsertLog(userId, date, { [field]: at });
}

export async function recordInstant(
  userId: string,
  timeZone: string,
  field: "wakeTime" | "sleepTime",
  at: Date,
): Promise<string> {
  const date = civilDate(timeZone, at);
  await upsertLog(userId, date, { [field]: at });
  return date;
}

export async function recordMood(userId: string, date: string, mood: number): Promise<void> {
  if (!isCivilDate(date)) throw new Error("date illisible");
  if (!isMood(mood)) throw new Error("humeur illisible");
  await upsertLog(userId, date, { mood });
}

export async function recordDailyPatch(
  userId: string,
  date: string,
  patch: DailyPatch,
): Promise<void> {
  if (!isCivilDate(date)) throw new Error("date illisible");
  await upsertLog(userId, date, patch);
}

export async function recordEvent(input: {
  userId: string;
  type: TimestampedEventType;
  occurredAt: Date;
  context: string | null;
  intensity: number | null;
}): Promise<string> {
  const created = await getPrisma().timestampedEvent.create({
    data: input,
    select: { id: true },
  });
  return created.id;
}

export async function removeOwnedEvent(userId: string, id: string): Promise<void> {
  await getPrisma().timestampedEvent.deleteMany({ where: { id, userId } });
}

export async function updateOwnedEvent(input: {
  userId: string;
  id: string;
  occurredAt: Date;
  context: string | null;
  intensity: number | null;
}): Promise<boolean> {
  const updated = await getPrisma().timestampedEvent.updateMany({
    where: { id: input.id, userId: input.userId },
    data: {
      occurredAt: input.occurredAt,
      context: input.context,
      intensity: input.intensity,
    },
  });
  return updated.count > 0;
}

export type MetricResult =
  | { ok: true; date?: string; eventId?: string }
  | { ok: false; error: string };

type MetricEvent = {
  type?: unknown;
  occurredAt?: unknown;
  context?: unknown;
  intensity?: unknown;
};

export async function applyMetricPayload(
  userId: string,
  timeZone: string,
  body: unknown,
): Promise<MetricResult> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Le corps de la requête doit être un objet JSON." };
  }
  const record = body as Record<string, unknown>;
  const patch: DailyPatch = {};
  const invalid: string[] = [];

  const takeScore = (field: ScoreField) => {
    if (!(field in record)) return;
    const value = score(record[field]);
    if (value == null) invalid.push(field);
    else patch[field] = value;
  };
  const takeMinutes = (field: MinuteField) => {
    if (!(field in record)) return;
    const value = minutes(record[field]);
    if (value == null) invalid.push(field);
    else patch[field] = value;
  };

  takeScore("energyLevel");
  takeScore("mentalState");
  takeScore("physicalState");
  takeScore("sleepQuality");
  takeMinutes("workMinutes");
  takeMinutes("socialMinutes");
  takeMinutes("sportMinutes");

  if ("notes" in record) {
    if (typeof record.notes !== "string" || record.notes.length > 4000) invalid.push("notes");
    else patch.notes = record.notes.trim() || null;
  }

  let event: MetricEvent | null = null;
  if ("event" in record && record.event != null) {
    if (typeof record.event !== "object" || Array.isArray(record.event)) invalid.push("event");
    else event = record.event as MetricEvent;
  }

  if (invalid.length > 0) {
    return { ok: false, error: `Valeur illisible : ${invalid.join(", ")}.` };
  }

  const hasPatch = Object.keys(patch).length > 0;
  if (!hasPatch && !event) {
    return { ok: false, error: "Indiquez une métrique ou un événement." };
  }

  let date = civilDate(timeZone);
  if (typeof record.date === "string") {
    if (!isCivilDate(record.date)) return { ok: false, error: "La date doit être AAAA-MM-JJ." };
    date = record.date;
  }

  let preparedEvent: {
    type: TimestampedEventType;
    occurredAt: Date;
    context: string | null;
    intensity: number | null;
  } | null = null;
  if (event) {
    if (typeof event.type !== "string" || !EVENT_TYPES.includes(event.type as (typeof EVENT_TYPES)[number])) {
      return { ok: false, error: "Type d'événement inconnu." };
    }
    let occurredAt = new Date();
    if (event.occurredAt != null) {
      if (typeof event.occurredAt !== "string") {
        return { ok: false, error: "L'heure de l'événement est illisible." };
      }
      const parsed = parseInstant(event.occurredAt, timeZone);
      if (!parsed) return { ok: false, error: "L'heure de l'événement est illisible." };
      occurredAt = parsed;
    }
    let context: string | null = null;
    if (event.context != null) {
      if (typeof event.context !== "string" || event.context.length > 2000) {
        return { ok: false, error: "Le contexte est trop long." };
      }
      context = event.context.trim() || null;
    }
    let intensity: number | null = null;
    if (event.intensity != null) {
      const value = score(event.intensity);
      if (value == null) return { ok: false, error: "L'intensité doit être un entier de 1 à 10." };
      intensity = value;
    }
    preparedEvent = {
      type: event.type as TimestampedEventType,
      occurredAt,
      context,
      intensity,
    };
  }

  if (hasPatch) {
    await recordDailyPatch(userId, date, patch);
    await mirrorPresetMinutes(userId, date, patch);
  }
  const eventId = preparedEvent
    ? await recordEvent({ userId, ...preparedEvent })
    : undefined;

  return { ok: true, date: hasPatch ? date : undefined, eventId };
}

export function readOptionalScore(raw: FormDataEntryValue | null): number | "invalid" | undefined {
  if (raw == null || raw === "") return undefined;
  const value = score(Number(raw));
  return value ?? "invalid";
}

export function readOptionalMinutes(raw: FormDataEntryValue | null): number | "invalid" | undefined {
  if (raw == null || raw === "") return undefined;
  const value = minutes(Number(raw));
  return value ?? "invalid";
}

export function proposedTitles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const titles: string[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || !("title" in item)) continue;
    const title = item.title;
    if (typeof title === "string" && title.trim()) titles.push(title.trim());
  }
  return titles;
}
