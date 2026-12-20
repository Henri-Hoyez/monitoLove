"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { civilDate } from "@/lib/civil-time";
import { writableDay } from "@/lib/day-view";
import { forgetCustomEmotion, noteEmotionAt, removeEmotionNote, updateEmotionContext } from "@/lib/emotion-data";

function refreshEmotions() {
  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/historique");
  revalidatePath("/raccourci/emotions");
}

export async function noteEmotion(
  name: string,
  time: string,
  context?: string | null,
  date?: string,
): Promise<ActionState & { id?: string }> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await noteEmotionAt(user.id, user.timezone, name, time, context, day.date);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true, id: result.id };
}

export async function saveEmotionContext(id: string, context: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await updateEmotionContext(user.id, id, context);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true };
}

export async function removeEmotion(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await removeEmotionNote(user.id, id);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true };
}

export async function forgetEmotion(name: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await forgetCustomEmotion(user.id, civilDate(user.timezone), name);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true };
}
