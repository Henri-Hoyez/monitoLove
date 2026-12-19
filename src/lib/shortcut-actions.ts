"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { addNamedActivityMinutes } from "@/lib/activities";
import { getCurrentUser } from "@/lib/auth";
import { civilDate, zonedLocalToDate } from "@/lib/civil-time";
import { forgetCustomEmotion, noteEmotionAt, removeEmotionNote } from "@/lib/emotion-data";
import { recordEvent } from "@/lib/journal";
import { issueShortcutKey, readShortcutKey, userFromShortcutKey } from "@/lib/shortcut-auth";

function refreshJournal() {
  revalidatePath("/");
  revalidatePath("/historique");
  revalidatePath("/parametres");
}

function refreshEmotions() {
  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/historique");
  revalidatePath("/raccourci/emotions");
}

export async function ensureShortcutKey(): Promise<{ key: string } | { error: string }> {
  const user = await getCurrentUser();
  const existing = await readShortcutKey(user.id);
  if (existing) return { key: existing };
  const key = await issueShortcutKey(user.id);
  revalidatePath("/parametres");
  return { key };
}

export async function rotateShortcutKey(): Promise<{ key: string } | { error: string }> {
  const user = await getCurrentUser();
  const key = await issueShortcutKey(user.id);
  revalidatePath("/parametres");
  return { key };
}

export async function addShortcutActivity(
  key: string,
  name: string,
  minutes: number,
): Promise<
  | { ok: true; name: string; total: number; applied: number }
  | { error: string }
> {
  const user = await userFromShortcutKey(key);
  if (!user) return { error: "Ce raccourci ne fonctionne plus." };
  const result = await addNamedActivityMinutes(
    user.id,
    name,
    minutes,
    civilDate(user.timezone),
  );
  if ("error" in result) return result;
  refreshJournal();
  return result;
}

export async function noteShortcutEmotion(
  key: string,
  name: string,
  time: string,
): Promise<ActionState & { id?: string }> {
  const user = await userFromShortcutKey(key);
  if (!user) return { error: "Ce raccourci ne fonctionne plus." };
  const result = await noteEmotionAt(user.id, user.timezone, name, time);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true, id: result.id };
}

export async function removeShortcutEmotion(key: string, id: string): Promise<ActionState> {
  const user = await userFromShortcutKey(key);
  if (!user) return { error: "Ce raccourci ne fonctionne plus." };
  const result = await removeEmotionNote(user.id, id);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true };
}

export async function forgetShortcutEmotion(key: string, name: string): Promise<ActionState> {
  const user = await userFromShortcutKey(key);
  if (!user) return { error: "Ce raccourci ne fonctionne plus." };
  const result = await forgetCustomEmotion(user.id, civilDate(user.timezone), name);
  if ("error" in result) return { error: result.error };
  refreshEmotions();
  return { ok: true };
}

export async function saveShortcutIdeation(
  key: string,
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await userFromShortcutKey(key);
  if (!user) return { error: "Ce raccourci ne fonctionne plus." };
  let occurredAt: Date;
  try {
    occurredAt = zonedLocalToDate(String(formData.get("occurredAt") ?? ""), user.timezone);
  } catch {
    return { error: "L'heure est illisible." };
  }
  const raw = Number(formData.get("intensity"));
  if (!Number.isInteger(raw) || raw < 1 || raw > 10) {
    return { error: "La puissance va de 1 à 10." };
  }
  const contextRaw = String(formData.get("context") ?? "");
  if (contextRaw.length > 2000) return { error: "Le contexte est trop long." };
  await recordEvent({
    userId: user.id,
    type: "SUICIDAL_IDEATION",
    occurredAt,
    context: contextRaw.trim() || null,
    intensity: raw,
  });
  refreshJournal();
  return { ok: true };
}
