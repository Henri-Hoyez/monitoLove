import "server-only";
import { civilDate, clockValue, isCivilDate, zonedLocalToDate } from "@/lib/civil-time";
import {
  cleanEmotionName,
  emotionBoard,
  emotionClock,
  isStarterEmotion,
  sortEmotionNotes,
  type EmotionChip,
  type EmotionNote,
} from "@/lib/emotions";
import { cleanFeelingContext, feelingLine } from "@/lib/feeling-note";
import { getPrisma } from "@/lib/prisma";

export type EmotionDay = {
  tags: EmotionChip[];
  notes: EmotionNote[];
};

async function ensureEmotion(userId: string, name: string, nameKey: string) {
  const prisma = getPrisma();
  const existing = await prisma.emotion.findUnique({
    where: { userId_nameKey: { userId, nameKey } },
  });
  if (existing) return existing;
  try {
    return await prisma.emotion.create({ data: { userId, name, nameKey } });
  } catch {
    const raced = await prisma.emotion.findUnique({
      where: { userId_nameKey: { userId, nameKey } },
    });
    if (!raced) throw new Error("émotion illisible");
    return raced;
  }
}

export async function loadEmotionDay(
  userId: string,
  date: string,
  timeZone: string,
): Promise<EmotionDay> {
  const prisma = getPrisma();
  const [stored, marks] = await Promise.all([
    prisma.emotion.findMany({
      where: { userId },
      select: { name: true, nameKey: true },
    }),
    prisma.emotionMark.findMany({
      where: { userId, date },
      orderBy: { occurredAt: "asc" },
      select: {
        id: true,
        occurredAt: true,
        context: true,
        emotion: { select: { name: true, nameKey: true } },
      },
    }),
  ]);
  const notes = sortEmotionNotes(
    marks.map((mark) => ({
      id: mark.id,
      name: mark.emotion.name,
      nameKey: mark.emotion.nameKey,
      time: clockValue(mark.occurredAt, timeZone),
      context: mark.context,
    })),
  );
  return {
    tags: emotionBoard(stored, new Set(notes.map((note) => note.nameKey))),
    notes,
  };
}

export async function loadEmotionNamesByDate(
  userId: string,
  timeZone: string,
  from: string,
  to: string,
): Promise<Map<string, string[]>> {
  const marks = await getPrisma().emotionMark.findMany({
    where: { userId, date: { gte: from, lte: to } },
    orderBy: { occurredAt: "asc" },
    select: { date: true, occurredAt: true, context: true, emotion: { select: { name: true } } },
  });
  const byDate = new Map<string, string[]>();
  for (const mark of marks) {
    const lines = byDate.get(mark.date) ?? [];
    lines.push(feelingLine(clockValue(mark.occurredAt, timeZone), mark.emotion.name, mark.context));
    byDate.set(mark.date, lines);
  }
  return byDate;
}

export async function noteEmotionAt(
  userId: string,
  timeZone: string,
  rawName: string,
  rawClock: string,
  rawContext?: string | null,
  date = civilDate(timeZone),
): Promise<{ ok: true; id: string } | { error: string }> {
  const cleaned = cleanEmotionName(rawName);
  if ("error" in cleaned) return cleaned;
  const noted = cleanFeelingContext(rawContext);
  if ("error" in noted) return noted;
  const clock = emotionClock(rawClock);
  if (!clock) return { error: "L'heure est illisible." };
  if (!isCivilDate(date)) return { error: "Cette journée n'est pas reconnue." };
  let occurredAt: Date;
  try {
    occurredAt = zonedLocalToDate(`${date}T${clock}`, timeZone);
  } catch {
    return { error: "L'heure est illisible." };
  }
  const prisma = getPrisma();
  const emotion = await ensureEmotion(userId, cleaned.name, cleaned.nameKey);
  const existing = await prisma.emotionMark.findFirst({
    where: { userId, emotionId: emotion.id, date, occurredAt },
    select: { id: true },
  });
  if (existing) {
    if (noted.context) {
      await prisma.emotionMark.updateMany({
        where: { id: existing.id, userId },
        data: { context: noted.context },
      });
    }
    return { ok: true, id: existing.id };
  }
  const created = await prisma.emotionMark.create({
    data: { userId, emotionId: emotion.id, date, occurredAt, context: noted.context },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

export async function updateEmotionContext(
  userId: string,
  id: string,
  rawContext: string | null | undefined,
): Promise<{ ok: true } | { error: string }> {
  if (!id) return { error: "Cette note n'est plus là." };
  const noted = cleanFeelingContext(rawContext);
  if ("error" in noted) return noted;
  const updated = await getPrisma().emotionMark.updateMany({
    where: { id, userId },
    data: { context: noted.context },
  });
  if (updated.count === 0) return { error: "Cette note n'est plus là." };
  return { ok: true };
}

export async function removeEmotionNote(
  userId: string,
  id: string,
): Promise<{ ok: true } | { error: string }> {
  if (!id) return { error: "Cette note n'est plus là." };
  await getPrisma().emotionMark.deleteMany({ where: { id, userId } });
  return { ok: true };
}

export async function forgetCustomEmotion(
  userId: string,
  date: string,
  rawName: string,
): Promise<{ ok: true } | { error: string }> {
  const cleaned = cleanEmotionName(rawName);
  if ("error" in cleaned) return cleaned;
  if (isStarterEmotion(cleaned.nameKey)) return { error: "Ce mot reste parmi les pistes." };
  const prisma = getPrisma();
  const emotion = await prisma.emotion.findUnique({
    where: { userId_nameKey: { userId, nameKey: cleaned.nameKey } },
    select: { id: true, marks: { select: { date: true } } },
  });
  if (!emotion) return { ok: true };
  if (emotion.marks.some((mark) => mark.date !== date)) {
    return { error: "Ce mot est déjà noté sur un jour passé." };
  }
  await prisma.emotion.deleteMany({ where: { id: emotion.id, userId } });
  return { ok: true };
}
