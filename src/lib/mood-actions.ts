"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { civilDate } from "@/lib/civil-time";
import { writableDay } from "@/lib/day-view";
import { noteMoodAt, removeMoodNote, updateMoodContext } from "@/lib/mood-data";

function refreshMood() {
  revalidatePath("/");
  revalidatePath("/historique");
  revalidatePath("/raccourci/emotions");
}

export async function noteMood(
  mood: number,
  time: string,
  context?: string | null,
  date?: string,
): Promise<ActionState & { id?: string }> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await noteMoodAt(user.id, user.timezone, mood, time, context, day.date);
  if ("error" in result) return { error: result.error };
  refreshMood();
  return { ok: true, id: result.id };
}

export async function saveMoodContext(id: string, context: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const result = await updateMoodContext(user.id, id, context);
  if ("error" in result) return { error: result.error };
  refreshMood();
  return { ok: true };
}

export async function removeMood(id: string, date?: string): Promise<ActionState> {
  const user = await getCurrentUser();
  const day = writableDay(date, civilDate(user.timezone));
  if ("error" in day) return { error: day.error };
  const result = await removeMoodNote(user.id, id, user.timezone, day.date);
  if ("error" in result) return { error: result.error };
  refreshMood();
  return { ok: true };
}
