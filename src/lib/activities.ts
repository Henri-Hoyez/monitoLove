import "server-only";
import {
  isActivityCategory,
  type ActivityCategory,
  type TodayActivity,
} from "@/lib/activity-types";
import { getPrisma } from "@/lib/prisma";
import { addedMinutes } from "@/lib/shortcut-minutes";

const NAME_LIMIT = 60;

type MinuteColumn = "workMinutes" | "socialMinutes" | "sportMinutes";

const PRESET_MINUTES: Record<MinuteColumn, { label: string; category: ActivityCategory }> = {
  workMinutes: { label: "Travail", category: "COST" },
  socialMinutes: { label: "Social", category: "SUPPORT" },
  sportMinutes: { label: "Sport", category: "REGULATION" },
};

const CATEGORY_ORDER: Record<ActivityCategory, number> = {
  COST: 0,
  SUPPORT: 1,
  REGULATION: 2,
};

export function activityNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");
}

function columnForKey(nameKey: string): MinuteColumn | null {
  if (nameKey === "travail" || nameKey === "work") return "workMinutes";
  if (nameKey === "social") return "socialMinutes";
  if (nameKey === "sport") return "sportMinutes";
  return null;
}

export function cleanActivityName(raw: string): { name: string; nameKey: string } | { error: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Indiquez un nom." };
  if (name.length > NAME_LIMIT) return { error: `${NAME_LIMIT} caractères au plus.` };
  return { name, nameKey: activityNameKey(name) };
}

async function ensureActivity(
  userId: string,
  name: string,
  nameKey: string,
  category: ActivityCategory,
  updateCategory: boolean,
) {
  const prisma = getPrisma();
  const existing = await prisma.activity.findUnique({
    where: { userId_nameKey: { userId, nameKey } },
  });
  if (existing) {
    if (!updateCategory || existing.category === category) return existing;
    return prisma.activity.update({ where: { id: existing.id }, data: { category } });
  }
  try {
    return await prisma.activity.create({ data: { userId, name, nameKey, category } });
  } catch {
    const raced = await prisma.activity.findUnique({
      where: { userId_nameKey: { userId, nameKey } },
    });
    if (!raced) throw new Error("activité illisible");
    if (!updateCategory || raced.category === category) return raced;
    return prisma.activity.update({ where: { id: raced.id }, data: { category } });
  }
}

async function syncPresetColumn(
  userId: string,
  date: string,
  nameKey: string,
  minutes: number | null,
) {
  const column = columnForKey(nameKey);
  if (!column) return;
  const prisma = getPrisma();
  if (minutes == null) {
    await prisma.dailyLog.updateMany({
      where: { userId, date },
      data: { [column]: null },
    });
    return;
  }
  await prisma.dailyLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, [column]: minutes },
    update: { [column]: minutes },
  });
}

export async function rememberActivity(userId: string, rawName: string, rawCategory: string) {
  if (!isActivityCategory(rawCategory)) return { error: "Choisissez une famille." };
  const cleaned = cleanActivityName(rawName);
  if ("error" in cleaned) return cleaned;
  const activity = await ensureActivity(userId, cleaned.name, cleaned.nameKey, rawCategory, true);
  return { ok: true as const, id: activity.id };
}

export async function setActivityCategory(userId: string, activityId: string, rawCategory: string) {
  if (!isActivityCategory(rawCategory)) return { error: "Cette famille n'existe pas." };
  const updated = await getPrisma().activity.updateMany({
    where: { id: activityId, userId },
    data: {
      category: rawCategory,
      ...(rawCategory !== "COST" ? { calendarMaxMinutes: null } : {}),
      ...(rawCategory === "SUPPORT" ? { framed: false } : {}),
    },
  });
  if (updated.count === 0) return { error: "Cette activité n'est plus dans la liste." };
  return { ok: true as const };
}

export async function writeActivityMinutes(
  userId: string,
  activityId: string,
  date: string,
  minutes: number | null,
): Promise<{ ok: true } | { error: string }> {
  const prisma = getPrisma();
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, userId },
  });
  if (!activity) return { error: "Cette activité n'est plus dans la liste." };
  if (minutes == null) {
    await prisma.activityEntry.deleteMany({ where: { activityId, date, userId } });
  } else {
    await prisma.activityEntry.upsert({
      where: { activityId_date: { activityId, date } },
      create: { userId, activityId, date, minutes },
      update: { minutes },
    });
  }
  await syncPresetColumn(userId, date, activity.nameKey, minutes);
  return { ok: true as const };
}

export async function addNamedActivityMinutes(
  userId: string,
  rawName: string,
  extra: number,
  date: string,
): Promise<{ ok: true; name: string; total: number; applied: number } | { error: string }> {
  const cleaned = cleanActivityName(rawName);
  if ("error" in cleaned) return { error: cleaned.error };
  const check = addedMinutes(0, extra);
  if ("error" in check) return { error: check.error };
  const activity = await ensureActivity(
    userId,
    cleaned.name,
    cleaned.nameKey,
    "REGULATION",
    false,
  );
  const existing = await getPrisma().activityEntry.findUnique({
    where: { activityId_date: { activityId: activity.id, date } },
    select: { minutes: true },
  });
  const next = addedMinutes(existing?.minutes ?? null, extra);
  if ("error" in next) return { error: next.error };
  const written = await writeActivityMinutes(userId, activity.id, date, next.minutes);
  if ("error" in written) return { error: written.error };
  return {
    ok: true,
    name: activity.name,
    total: next.minutes,
    applied: next.applied,
  };
}

export async function forgetActivity(userId: string, activityId: string) {
  const prisma = getPrisma();
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, userId },
    select: { nameKey: true },
  });
  await prisma.activity.deleteMany({ where: { id: activityId, userId } });
  if (!activity) return;
  const column = columnForKey(activity.nameKey);
  if (!column) return;
  await prisma.dailyLog.updateMany({
    where: { userId },
    data: { [column]: null },
  });
}

export async function listTodayActivities(userId: string, date: string): Promise<TodayActivity[]> {
  const activities = await getPrisma().activity.findMany({
    where: { userId },
    include: {
      entries: { where: { date }, select: { minutes: true } },
    },
  });
  return activities
    .map((activity) => ({
      id: activity.id,
      name: activity.name,
      category: activity.category,
      minutes: activity.entries[0]?.minutes ?? null,
    }))
    .sort(
      (a, b) =>
        CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] ||
        a.name.localeCompare(b.name, "fr"),
    );
}

export async function mirrorPresetMinutes(
  userId: string,
  date: string,
  patch: Partial<Record<MinuteColumn, number>>,
) {
  for (const [field, preset] of Object.entries(PRESET_MINUTES) as Array<
    [MinuteColumn, { label: string; category: ActivityCategory }]
  >) {
    const minutes = patch[field];
    if (typeof minutes !== "number") continue;
    const cleaned = cleanActivityName(preset.label);
    if ("error" in cleaned) continue;
    const activity = await ensureActivity(
      userId,
      cleaned.name,
      cleaned.nameKey,
      preset.category,
      false,
    );
    await getPrisma().activityEntry.upsert({
      where: { activityId_date: { activityId: activity.id, date } },
      create: { userId, activityId: activity.id, date, minutes },
      update: { minutes },
    });
  }
}
