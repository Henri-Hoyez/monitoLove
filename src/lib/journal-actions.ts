"use server";

import { revalidatePath } from "next/cache";
import type { TimestampedEventType } from "@/generated/prisma/client";
import type { ActionState } from "@/lib/action-state";
import { generateApiKey, hashApiKey } from "@/lib/api-key";
import { getCurrentUser } from "@/lib/auth";
import { civilDate, isTimeZone, zonedLocalToDate } from "@/lib/civil-time";
import {
  forgetActivity,
  rememberActivity,
  setActivityCategory,
  writeActivityMinutes,
} from "@/lib/activities";
import { recordDailyPatch, recordEvent, recordMood, removeOwnedEvent, updateOwnedEvent } from "@/lib/journal";
import { isMood } from "@/lib/mood";
import { getPrisma } from "@/lib/prisma";

const EVENT_TYPES = [
  "SUICIDAL_IDEATION",
  "IMPORTANT_MOMENT",
  "SPORT",
  "SOCIAL",
  "OTHER",
] as const;

function refreshJournal() {
  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/historique");
}

function readEventFields(
  type: string,
  formData: FormData,
  timeZone: string,
): { occurredAt: Date; context: string | null; intensity: number | null } | { error: string } {
  let occurredAt: Date;
  try {
    occurredAt = zonedLocalToDate(String(formData.get("occurredAt") ?? ""), timeZone);
  } catch {
    return { error: "L'heure est illisible." };
  }
  const contextRaw = String(formData.get("context") ?? "");
  if (contextRaw.length > 2000) return { error: "Le contexte est trop long." };
  let intensity: number | null = null;
  if (type === "SUICIDAL_IDEATION" || type === "IMPORTANT_MOMENT") {
    const raw = Number(formData.get("intensity"));
    if (!Number.isInteger(raw) || raw < 1 || raw > 10) {
      return { error: "La puissance va de 1 à 10." };
    }
    intensity = raw;
  }
  return { occurredAt, context: contextRaw.trim() || null, intensity };
}

export async function saveEvent(
  type: string,
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  if (!EVENT_TYPES.includes(type as (typeof EVENT_TYPES)[number])) {
    return { error: "Type d'événement inconnu." };
  }
  const user = await getCurrentUser();
  const fields = readEventFields(type, formData, user.timezone);
  if ("error" in fields) return { error: fields.error };
  await recordEvent({
    userId: user.id,
    type: type as TimestampedEventType,
    occurredAt: fields.occurredAt,
    context: fields.context,
    intensity: fields.intensity,
  });
  refreshJournal();
  return { ok: true };
}

export async function updateEvent(
  id: string,
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  if (!id || id.length > 80) return { error: "Cet événement n'est plus dans la liste." };
  const user = await getCurrentUser();
  const existing = await getPrisma().timestampedEvent.findFirst({
    where: { id, userId: user.id },
    select: { type: true },
  });
  if (!existing) return { error: "Cet événement n'est plus dans la liste." };
  const fields = readEventFields(existing.type, formData, user.timezone);
  if ("error" in fields) return { error: fields.error };
  const updated = await updateOwnedEvent({
    userId: user.id,
    id,
    occurredAt: fields.occurredAt,
    context: fields.context,
    intensity: fields.intensity,
  });
  if (!updated) return { error: "Cet événement n'est plus dans la liste." };
  refreshJournal();
  return { ok: true };
}

export async function removeEvent(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (id) await removeOwnedEvent(user.id, id);
  refreshJournal();
}

const SCORE_FIELDS = ["energyLevel", "mentalState", "physicalState", "sleepQuality"] as const;

export async function saveJournalNote(text: string): Promise<ActionState> {
  if (text.length > 4000) return { error: "Le texte va jusqu'à 4000 caractères." };
  const user = await getCurrentUser();
  await recordDailyPatch(user.id, civilDate(user.timezone), {
    notes: text.trim() || null,
  });
  refreshJournal();
  return { ok: true };
}

export async function saveMood(value: number): Promise<ActionState> {
  if (!isMood(value)) return { error: "L'humeur va de très bas à très bien." };
  const user = await getCurrentUser();
  await recordMood(user.id, civilDate(user.timezone), value);
  refreshJournal();
  return { ok: true };
}

export async function saveScore(field: string, value: number): Promise<ActionState> {
  if (!SCORE_FIELDS.includes(field as (typeof SCORE_FIELDS)[number])) {
    return { error: "Cette note n'est pas reconnue." };
  }
  if (!Number.isInteger(value) || value < 1 || value > 10) {
    return { error: "Chaque valeur va de 1 à 10." };
  }
  const user = await getCurrentUser();
  await recordDailyPatch(user.id, civilDate(user.timezone), {
    [field]: value,
  });
  refreshJournal();
  return { ok: true };
}

function readMinutes(raw: string): { minutes: number | null } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { minutes: null };
  if (!/^\d+$/.test(trimmed)) return { error: "Les minutes vont de 0 à 1440." };
  const minutes = Number(trimmed);
  if (minutes > 1440) return { error: "Les minutes vont de 0 à 1440." };
  return { minutes };
}

export async function addActivity(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const minutes = readMinutes(String(formData.get("minutes") ?? ""));
  if ("error" in minutes) return { error: minutes.error };
  const user = await getCurrentUser();
  const result = await rememberActivity(
    user.id,
    String(formData.get("name") ?? ""),
    String(formData.get("category") ?? ""),
  );
  if ("error" in result) return { error: result.error };
  if (minutes.minutes != null) {
    const written = await writeActivityMinutes(
      user.id,
      result.id,
      civilDate(user.timezone),
      minutes.minutes,
    );
    if ("error" in written) return { error: written.error };
  }
  refreshJournal();
  return { ok: true };
}

export async function saveActivityCategory(
  activityId: string,
  category: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await setActivityCategory(user.id, activityId, category);
  if ("error" in result) return { error: result.error };
  refreshJournal();
  return { ok: true };
}

export async function saveActivityMinutes(activityId: string, raw: string): Promise<ActionState> {
  const parsed = readMinutes(raw);
  if ("error" in parsed) return { error: parsed.error };
  const minutes = parsed.minutes;
  const user = await getCurrentUser();
  const result = await writeActivityMinutes(
    user.id,
    activityId,
    civilDate(user.timezone),
    minutes,
  );
  if ("error" in result) return { error: result.error };
  refreshJournal();
  return { ok: true };
}

export async function removeActivity(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (id) await forgetActivity(user.id, id);
  refreshJournal();
}

export async function ignoreProposal(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Cette proposition est introuvable." };
  await getPrisma().scheduleProposal.updateMany({
    where: { id, userId: user.id, status: "PENDING" },
    data: { status: "REJECTED" },
  });
  revalidatePath("/");
  return { ok: true };
}

export async function saveTimezone(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const timezone = String(formData.get("timezone") ?? "").trim();
  if (!isTimeZone(timezone)) return { error: "Ce fuseau n'est pas reconnu." };
  await getPrisma().userConfig.update({
    where: { id: user.id },
    data: { timezone },
  });
  revalidatePath("/");
  revalidatePath("/historique");
  revalidatePath("/parametres");
  return { ok: true };
}

export async function rotateApiKey(
  _state: ActionState | null,
  _formData: FormData,
): Promise<ActionState> {
  void _state;
  void _formData;
  const user = await getCurrentUser();
  const key = generateApiKey();
  await getPrisma().userConfig.update({
    where: { id: user.id },
    data: { apiKeyHash: hashApiKey(key) },
  });
  revalidatePath("/parametres");
  return { ok: true, key };
}
