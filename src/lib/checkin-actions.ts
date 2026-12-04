"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { civilDate } from "@/lib/civil-time";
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

function refreshCheckin() {
  revalidatePath("/");
  revalidatePath("/parametres");
  revalidatePath("/historique");
}

export async function saveCheckinScore(metricId: string, value: number): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await saveCheckinScale(user.id, metricId, civilDate(user.timezone), value);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function saveCheckinTally(metricId: string, value: number): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await saveCheckinCount(user.id, metricId, civilDate(user.timezone), value);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}

export async function saveCheckinChoice(metricId: string, value: boolean): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await saveCheckinBool(user.id, metricId, civilDate(user.timezone), value);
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

export async function deleteCheckinQuestion(metricId: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await removeCheckinMetric(user.id, metricId);
  if ("error" in result) return { error: result.error };
  refreshCheckin();
  return { ok: true };
}
