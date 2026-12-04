"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { runDailyJobs } from "@/lib/daily-job";
import { getPrisma } from "@/lib/prisma";
import { clockMinutes } from "@/lib/reminder-clock";

function parseClockField(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return null;
  const clock = `${match[1]}:${match[2]}`;
  return clockMinutes(clock) == null ? null : clock;
}

export async function saveNotificationSettings(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const morningRaw = String(formData.get("morningReminder") ?? "");
  const eveningRaw = String(formData.get("eveningReminder") ?? "");
  const evaluationRaw = String(formData.get("evaluationTime") ?? "");
  const morning = parseClockField(morningRaw);
  const evening = parseClockField(eveningRaw);
  const evaluation = parseClockField(evaluationRaw);
  if (morningRaw.trim() && !morning) return { error: "Le rappel du matin a une heure, ou reste vide." };
  if (eveningRaw.trim() && !evening) return { error: "Le rappel du soir a une heure, ou reste vide." };
  if (!evaluation) return { error: "L'évaluation a une heure." };

  await getPrisma().userConfig.update({
    where: { id: user.id },
    data: {
      morningReminderLocalTime: morning,
      eveningReminderLocalTime: evening,
      evaluationLocalTime: evaluation,
    },
  });
  revalidatePath("/parametres");
  return { ok: true };
}

export async function runEvaluationNow(
  _state: ActionState | null,
  _formData: FormData,
): Promise<ActionState> {
  void _state;
  void _formData;
  const user = await getCurrentUser();
  const result = await runDailyJobs({ manualUserId: user.id });
  revalidatePath("/");
  if (result.failed) return { error: result.message };
  return { ok: true, message: result.message };
}
