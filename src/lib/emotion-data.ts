import "server-only";
import { civilDate, clockValue, zonedLocalToDate } from "@/lib/civil-time";
import {
  cleanEmotionName,
  emotionBoard,
  emotionClock,
  isStarterEmotion,
  sortEmotionNotes,
  type EmotionChip,
  type EmotionNote,
} from "@/lib/emotions";
import { getPrisma } from "@/lib/prisma";

export type EmotionDay = {
  tags: EmotionChip[];
  notes: EmotionNote[];
};

export type JournalMemory = {
  date: string;
  notes: string | null;
  emotions: string[];
};

function emotionLine(time: string, name: string): string {
  return `${time} ${name}`;
}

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
    select: { date: true, occurredAt: true, emotion: { select: { name: true } } },
  });
  const byDate = new Map<string, string[]>();
  for (const mark of marks) {
    const lines = byDate.get(mark.date) ?? [];
    lines.push(emotionLine(clockValue(mark.occurredAt, timeZone), mark.emotion.name));
    byDate.set(mark.date, lines);
  }
  return byDate;
}

export async function loadJournalMemory(
  userId: string,
  timeZone: string,
  beforeDate: string,
  take = 14,
): Promise<JournalMemory[]> {
  const prisma = getPrisma();
  const [logs, marks] = await Promise.all([
    prisma.dailyLog.findMany({
      where: { userId, date: { lt: beforeDate }, notes: { not: null } },
      orderBy: { date: "desc" },
      take: 40,
      select: { date: true, notes: true },
    }),
    prisma.emotionMark.findMany({
      where: { userId, date: { lt: beforeDate } },
      orderBy: [{ date: "desc" }, { occurredAt: "asc" }],
      take: 200,
      select: { date: true, occurredAt: true, emotion: { select: { name: true } } },
    }),
  ]);
  const notes = new Map(
    logs.flatMap((log) => (log.notes?.trim() ? [[log.date, log.notes] as const] : [])),
  );
  const emotions = new Map<string, string[]>();
  for (const mark of marks) {
    const lines = emotions.get(mark.date) ?? [];
    lines.push(emotionLine(clockValue(mark.occurredAt, timeZone), mark.emotion.name));
    emotions.set(mark.date, lines);
  }
  return [...new Set([...notes.keys(), ...emotions.keys()])]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, take)
    .map((date) => ({
      date,
      notes: notes.get(date) ?? null,
      emotions: emotions.get(date) ?? [],
    }));
}

export async function noteEmotionAt(
  userId: string,
  timeZone: string,
  rawName: string,
  rawClock: string,
): Promise<{ ok: true; id: string } | { error: string }> {
  const cleaned = cleanEmotionName(rawName);
  if ("error" in cleaned) return cleaned;
  const clock = emotionClock(rawClock);
  if (!clock) return { error: "L'heure est illisible." };
  const date = civilDate(timeZone);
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
  if (existing) return { ok: true, id: existing.id };
  const created = await prisma.emotionMark.create({
    data: { userId, emotionId: emotion.id, date, occurredAt },
    select: { id: true },
  });
  return { ok: true, id: created.id };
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
