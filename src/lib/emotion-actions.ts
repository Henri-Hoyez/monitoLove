"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { civilDate } from "@/lib/civil-time";
import { forgetCustomEmotion, noteEmotionAt, removeEmotionNote } from "@/lib/emotion-data";

function refreshEmotions() {
  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/historique");
  revalidatePath("/raccourci/emotions");
}

export async function noteEmotion(name: string, time: string): Promise<ActionState & { id?: string }> {
  const user = await getCurrentUser();
  const result = await noteEmotionAt(user.id, user.timezone, name, time);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true, id: result.id };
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
