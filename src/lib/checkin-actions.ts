"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { addCivilDays, civilDate, clockValue, zonedLocalToDate } from "@/lib/civil-time";
import { writableDay } from "@/lib/day-view";
import {
  addCheckinMetric,
  moveCheckinMetric,
  removeCheckinMetric,
  renameCheckinMetric,
  saveCheckinBool,
  saveCheckinCount,
  saveCheckinScale,
  setCheckinEnabled,
} from "@/lib/checkin-data";
import { isClock, nightBounds, rhythmWrites } from "@/lib/checkin-rhythm";
import { setLogInstant } from "@/lib/journal";
import { getPrisma } from "@/lib/prisma";

function refreshCheckin() {
  revalidatePath("/");
  revalidatePath("/parametres");
  revalidatePath("/historique");
}

export async function saveCheckinScore(
  metricId: string,
  value: number,
  date?: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await saveCheckinScale(user.id, metricId, day.date, value);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function saveCheckinTally(
  metricId: string,
  value: number,
  date?: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await saveCheckinCount(user.id, metricId, day.date, value);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function saveCheckinChoice(
  metricId: string,
  value: boolean,
  date?: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await saveCheckinBool(user.id, metricId, day.date, value);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function createCheckinMetric(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await addCheckinMetric(
    user.id,
    String(formData.get("label") ?? ""),
    String(formData.get("kind") ?? ""),
  );
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function renameCheckinQuestion(metricId: string, label: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await renameCheckinMetric(user.id, metricId, label);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function toggleCheckinQuestion(metricId: string, enabled: boolean): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await setCheckinEnabled(user.id, metricId, enabled);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function shiftCheckinQuestion(metricId: string, direction: "up" | "down"): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await moveCheckinMetric(user.id, metricId, direction);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function saveCheckinRhythm(
  field: "bed" | "wake",
  value: string | null,
  date?: string,
): Promise<ActionState> {
  if (field !== "bed" && field !== "wake") return { error: "Cette heure n'est pas reconnue." };
  if (value != null && !isClock(value)) return { error: "L'heure est illisible." };
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const today = day.date;
  const yesterday = addCivilDays(today, -1);
  const prisma = getPrisma();
  const [todayLog, yesterdayLog] = await Promise.all([
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      select: { wakeTime: true, sleepTime: true },
    }),
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: yesterday } },
      select: { sleepTime: true },
    }),
  ]);
  const bounds = nightBounds(
    yesterdayLog?.sleepTime ?? null,
    todayLog?.sleepTime ?? null,
    todayLog?.wakeTime ?? null,
  );
  const writes = rhythmWrites({
    bed: bounds.bed ? clockValue(bounds.bed, user.timezone) : null,
    wake: bounds.wake ? clockValue(bounds.wake, user.timezone) : null,
    field,
    next: value,
  });
  for (const write of writes) {
    const date = write.day === "today" ? today : yesterday;
    const at = write.time ? zonedLocalToDate(`${date}T${write.time}`, user.timezone) : null;
    await setLogInstant(user.id, date, write.field, at);
  }
  refreshCheckin();
  return { ok: true };
}

export async function deleteCheckinQuestion(metricId: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await removeCheckinMetric(user.id, metricId);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}
