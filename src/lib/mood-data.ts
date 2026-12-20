import "server-only";
import { civilDate, clockValue, isCivilDate, zonedLocalToDate } from "@/lib/civil-time";
import { emotionClock } from "@/lib/emotions";
import { cleanFeelingContext } from "@/lib/feeling-note";
import { isMood, lastMoodValue, moodByValue, moodLine, sortMoodNotes, type MoodNote } from "@/lib/mood";
import { getPrisma } from "@/lib/prisma";

export type MoodDay = {
  notes: MoodNote[];
};

async function syncDailyMood(userId: string, date: string): Promise<void> {
  const prisma = getPrisma();
  const marks = await prisma.moodMark.findMany({
    where: { userId, date },
    select: { mood: true, occurredAt: true },
  });
  if (marks.length === 0) return;
  const mood = lastMoodValue(marks);
  if (mood == null) return;
  await prisma.dailyLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, mood },
    update: { mood },
  });
}

export async function loadMoodDay(
  userId: string,
  date: string,
  timeZone: string,
): Promise<MoodDay> {
  const prisma = getPrisma();
  const [marks, log] = await Promise.all([
    prisma.moodMark.findMany({
      where: { userId, date },
      orderBy: { occurredAt: "asc" },
      select: { id: true, mood: true, occurredAt: true, context: true },
    }),
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId, date } },
      select: { mood: true },
    }),
  ]);
  const notes = sortMoodNotes(
    marks.flatMap((mark) => {
      if (!isMood(mark.mood)) return [];
      return [{
        id: mark.id,
        mood: mark.mood,
        time: clockValue(mark.occurredAt, timeZone),
        context: mark.context,
      }];
    }),
  );
  if (notes.length === 0 && log?.mood != null && isMood(log.mood)) {
    return { notes: [{ id: "legacy", mood: log.mood, time: null, context: null }] };
  }
  return { notes };
}

export async function loadMoodLinesByDate(
  userId: string,
  timeZone: string,
  from: string,
  to: string,
): Promise<Map<string, { lines: string[]; latest: number | null }>> {
  const marks = await getPrisma().moodMark.findMany({
    where: { userId, date: { gte: from, lte: to } },
    orderBy: { occurredAt: "asc" },
    select: { date: true, mood: true, occurredAt: true, context: true },
  });
  const byDate = new Map<string, typeof marks>();
  for (const mark of marks) {
    const current = byDate.get(mark.date) ?? [];
    current.push(mark);
    byDate.set(mark.date, current);
  }
  return new Map(
    [...byDate.entries()].map(([date, dayMarks]) => {
      const ordered = [...dayMarks].sort(
        (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime() || a.mood - b.mood,
      );
      return [
        date,
        {
          lines: ordered.flatMap((mark) => {
            const label = moodByValue(mark.mood)?.label;
            return label ? [moodLine(clockValue(mark.occurredAt, timeZone), label, mark.context)] : [];
          }),
          latest: lastMoodValue(ordered),
        },
      ];
    }),
  );
}

export async function noteMoodAt(
  userId: string,
  timeZone: string,
  rawMood: number,
  rawClock: string,
  rawContext?: string | null,
  date = civilDate(timeZone),
): Promise<{ ok: true; id: string } | { error: string }> {
  if (!isMood(rawMood)) return { error: "L'humeur va de très bas à très bien." };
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
  const existing = await prisma.moodMark.findFirst({
    where: { userId, date, mood: rawMood, occurredAt },
    select: { id: true },
  });
  if (existing) {
    if (noted.context) {
      await prisma.moodMark.updateMany({
        where: { id: existing.id, userId },
        data: { context: noted.context },
      });
    }
    await syncDailyMood(userId, date);
    return { ok: true, id: existing.id };
  }
  const created = await prisma.moodMark.create({
    data: { userId, date, mood: rawMood, occurredAt, context: noted.context },
    select: { id: true },
  });
  await syncDailyMood(userId, date);
  return { ok: true, id: created.id };
}

export async function updateMoodContext(
  userId: string,
  id: string,
  rawContext: string | null | undefined,
): Promise<{ ok: true } | { error: string }> {
  if (!id || id === "legacy") return { error: "Cette note n'est plus là." };
  const noted = cleanFeelingContext(rawContext);
  if ("error" in noted) return noted;
  const updated = await getPrisma().moodMark.updateMany({
    where: { id, userId },
    data: { context: noted.context },
  });
  if (updated.count === 0) return { error: "Cette note n'est plus là." };
  return { ok: true };
}

export async function removeMoodNote(
  userId: string,
  id: string,
  timeZone: string,
  date = civilDate(timeZone),
): Promise<{ ok: true } | { error: string }> {
  if (!id) return { error: "Cette note n'est plus là." };
  const prisma = getPrisma();
  if (id === "legacy") {
    await prisma.dailyLog.updateMany({
      where: { userId, date },
      data: { mood: null },
    });
    return { ok: true };
  }
  const existing = await prisma.moodMark.findFirst({
    where: { id, userId },
    select: { date: true },
  });
  if (!existing) return { ok: true };
  await prisma.moodMark.deleteMany({ where: { id, userId } });
  const remaining = await prisma.moodMark.count({ where: { userId, date: existing.date } });
  if (remaining === 0) {
    await prisma.dailyLog.updateMany({
      where: { userId, date: existing.date },
      data: { mood: null },
    });
  } else {
    await syncDailyMood(userId, existing.date);
  }
  return { ok: true };
}
