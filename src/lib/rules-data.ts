import "server-only";
import { addCivilDays, civilDate, zonedLocalToDate } from "@/lib/civil-time";
import { getPrisma } from "@/lib/prisma";
import type { DayFacts } from "@/lib/rule-model";
import { workMinutesFromSources } from "@/lib/rules-engine";

export async function loadDayFacts(
  userId: string,
  timeZone: string,
  windowDays: number,
  now = new Date(),
): Promise<{ referenceDate: string; days: DayFacts[] }> {
  const referenceDate = civilDate(timeZone, now);
  const span = Math.min(30, Math.max(1, Math.floor(windowDays)));
  const start = addCivilDays(referenceDate, -(span - 1));
  const rangeStart = zonedLocalToDate(`${start}T00:00`, timeZone);
  const rangeEnd = new Date(zonedLocalToDate(`${referenceDate}T23:59`, timeZone).getTime() + 59_999);
  const prisma = getPrisma();
  const [logs, events, entries] = await Promise.all([
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: start, lte: referenceDate } },
    }),
    prisma.timestampedEvent.findMany({
      where: {
        userId,
        type: "SUICIDAL_IDEATION",
        occurredAt: { gte: rangeStart, lte: rangeEnd },
      },
      select: { occurredAt: true },
    }),
    prisma.activityEntry.findMany({
      where: { userId, date: { gte: start, lte: referenceDate } },
      include: { activity: { select: { category: true } } },
    }),
  ]);

  const logsByDate = new Map(logs.map((log) => [log.date, log]));
  const ideationByDate = new Map<string, number>();
  for (const event of events) {
    const date = civilDate(timeZone, event.occurredAt);
    ideationByDate.set(date, (ideationByDate.get(date) ?? 0) + 1);
  }
  const costByDate = new Map<string, number>();
  const costDates = new Set<string>();
  for (const entry of entries) {
    if (entry.activity.category !== "COST") continue;
    costDates.add(entry.date);
    costByDate.set(entry.date, (costByDate.get(entry.date) ?? 0) + entry.minutes);
  }

  const days: DayFacts[] = [];
  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const date = addCivilDays(referenceDate, -offset);
    const log = logsByDate.get(date);
    days.push({
      date,
      energy: log?.energyLevel ?? null,
      mental: log?.mentalState ?? null,
      sleep: log?.sleepQuality ?? null,
      workMinutes: workMinutesFromSources(
        costDates.has(date) ? (costByDate.get(date) ?? 0) : null,
        log?.workMinutes ?? null,
      ),
      ideationCount: ideationByDate.get(date) ?? 0,
    });
  }
  return { referenceDate, days };
}
