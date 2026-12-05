"use server";

import { revalidatePath } from "next/cache";
import { calendarFrame } from "@/lib/activity-calendar";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { ENERGY_POINTS_MAX, ENERGY_POINTS_MIN } from "@/lib/energy";
import { getPrisma } from "@/lib/prisma";

const SOURCES = ["CHECKIN", "IDEATION", "MOMENT", "ACTIVITY"] as const;

export async function saveEnergyPoints(
  source: string,
  sourceKey: string,
  points: number,
): Promise<ActionState> {
  if (!SOURCES.includes(source as (typeof SOURCES)[number])) {
    return { error: "Ce paramètre n'est pas reconnu." };
  }
  if (!sourceKey || sourceKey.length > 80) return { error: "Ce paramètre n'est pas reconnu." };
  if (!Number.isInteger(points) || points < ENERGY_POINTS_MIN || points > ENERGY_POINTS_MAX) {
    return { error: `Les points vont de ${ENERGY_POINTS_MIN} à ${ENERGY_POINTS_MAX}.` };
  }
  const user = await getCurrentUser();
  const updated = await getPrisma().energyWeight.updateMany({
    where: { userId: user.id, source: source as (typeof SOURCES)[number], sourceKey },
    data: { points },
  });
  if (updated.count === 0) return { error: "Ce paramètre n'est plus dans la liste." };
  revalidatePath("/");
  revalidatePath("/parametres");
  return { ok: true };
}

export async function saveActivityCalendar(
  activityId: string,
  framed: boolean,
  maxMinutes: number | null,
): Promise<ActionState> {
  if (!activityId || activityId.length > 80) return { error: "Cette activité n'est plus dans la liste." };
  const user = await getCurrentUser();
  const prisma = getPrisma();
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, userId: user.id },
    select: { category: true },
  });
  if (!activity) return { error: "Cette activité n'est plus dans la liste." };
  const next = calendarFrame(activity.category, framed, maxMinutes);
  if ("error" in next) return next;
  await prisma.activity.updateMany({
    where: { id: activityId, userId: user.id },
    data: { framed: next.framed, calendarMaxMinutes: next.maxMinutes },
  });
  revalidatePath("/parametres");
  return { ok: true };
}
