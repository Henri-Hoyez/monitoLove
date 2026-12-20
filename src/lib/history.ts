import "server-only";
import {
  addCivilDays,
  civilDate,
  dateTimeLocalValue,
  formatCivilDate,
  formatClock,
  recentCivilDates,
  zonedLocalToDate,
} from "@/lib/civil-time";
import type { ActivityCategory } from "@/lib/activity-types";
import type { HistoryActivity, HistorySnapshot, WindowDays } from "@/lib/history-types";
import { EVENT_LABELS } from "@/lib/journal";
import { answersByDate } from "@/lib/checkin-data";
import { loadEmotionNamesByDate } from "@/lib/emotion-data";
import { loadEnergyReadings } from "@/lib/energy-data";
import { moodByValue, moodLine } from "@/lib/mood";
import { loadMoodLinesByDate } from "@/lib/mood-data";
import { getPrisma } from "@/lib/prisma";

export type { HistoryEvent, HistoryPoint, HistorySnapshot, WindowDays } from "@/lib/history-types";

export function parseWindowDays(value: string | undefined): WindowDays {
  return value === "30" ? 30 : 7;
}

function tallyEvents(
  events: Array<{ type: string; occurredAt: Date; intensity: number | null }>,
  type: string,
  timeZone: string,
) {
  const byDate = new Map<string, { count: number; peak: number | null }>();
  for (const event of events) {
    if (event.type !== type) continue;
    const date = civilDate(timeZone, event.occurredAt);
    const current = byDate.get(date) ?? { count: 0, peak: null };
    current.count += 1;
    if (event.intensity != null && (current.peak == null || event.intensity > current.peak)) {
      current.peak = event.intensity;
    }
    byDate.set(date, current);
  }
  return byDate;
}

export async function loadHistory(
  userId: string,
  timeZone: string,
  days: WindowDays,
  now = new Date(),
): Promise<HistorySnapshot> {
  const dates = recentCivilDates(timeZone, days, now);
  const from = dates[0] ?? addCivilDays(recentCivilDates(timeZone, 1, now)[0] ?? "1970-01-01", 0);
  const to = dates[dates.length - 1] ?? from;
  const rangeStart = zonedLocalToDate(`${from}T00:00`, timeZone);
  const rangeEnd = new Date(zonedLocalToDate(`${to}T23:59`, timeZone).getTime() + 59_999);

  const prisma = getPrisma();
  const [logs, events, entries, answers, energy, emotions, moods] = await Promise.all([
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: from, lte: to } },
    }),
    prisma.timestampedEvent.findMany({
      where: { userId, occurredAt: { gte: rangeStart, lte: rangeEnd } },
      orderBy: { occurredAt: "desc" },
    }),
    prisma.activityEntry.findMany({
      where: { userId, date: { gte: from, lte: to } },
      include: { activity: { select: { name: true, nameKey: true, category: true } } },
    }),
    answersByDate(userId, from, to),
    loadEnergyReadings(userId, timeZone, dates),
    loadEmotionNamesByDate(userId, timeZone, from, to),
    loadMoodLinesByDate(userId, timeZone, from, to),
  ]);

  const byDate = new Map(logs.map((log) => [log.date, log]));
  const activitiesByDate = new Map<string, Map<string, HistoryActivity>>();
  for (const entry of entries) {
    const day = activitiesByDate.get(entry.date) ?? new Map();
    day.set(entry.activity.nameKey, {
      name: entry.activity.name,
      minutes: entry.minutes,
      category: entry.activity.category,
    });
    activitiesByDate.set(entry.date, day);
  }
  const ideationByDate = tallyEvents(events, "SUICIDAL_IDEATION", timeZone);
  const momentByDate = tallyEvents(events, "IMPORTANT_MOMENT", timeZone);

  const points = dates.map((date) => {
    const log = byDate.get(date);
    const timedMoods = moods.get(date);
    const legacyMood = moodByValue(log?.mood)?.label;
    const named = new Map(activitiesByDate.get(date) ?? []);
    const legacy: Array<[string, string, ActivityCategory, number | null | undefined]> = [
      ["travail", "Travail", "COST", log?.workMinutes],
      ["social", "Social", "SUPPORT", log?.socialMinutes],
      ["sport", "Sport", "REGULATION", log?.sportMinutes],
    ];
    for (const [key, name, category, minutes] of legacy) {
      if (minutes == null || named.has(key)) continue;
      named.set(key, { name, minutes, category });
    }
    return {
      date,
      label: formatCivilDate(date, timeZone),
      energy: log?.energyLevel ?? null,
      mental: log?.mentalState ?? null,
      physical: log?.physicalState ?? null,
      sleep: log?.sleepQuality ?? null,
      mood: timedMoods?.latest ?? log?.mood ?? null,
      moods: timedMoods?.lines ?? (legacyMood ? [moodLine(null, legacyMood)] : []),
      activities: [...named.values()].sort((a, b) => a.name.localeCompare(b.name, "fr")),
      answers: (answers.get(date) ?? []).map(({ label, value }) => ({ label, value })),
      ideationCount: ideationByDate.get(date)?.count ?? 0,
      ideationPeak: ideationByDate.get(date)?.peak ?? null,
      momentCount: momentByDate.get(date)?.count ?? 0,
      momentPeak: momentByDate.get(date)?.peak ?? null,
      capacity: energy.get(date)?.level ?? null,
      capacityToday: energy.get(date)?.today ?? null,
      capacityYesterday: energy.get(date)?.yesterday ?? null,
      wake: log?.wakeTime ? formatClock(log.wakeTime, timeZone) : null,
      sleepTime: log?.sleepTime ? formatClock(log.sleepTime, timeZone) : null,
      notes: log?.notes ?? null,
      emotions: emotions.get(date) ?? [],
    };
  });

  return {
    days,
    from,
    to,
    points,
    events: events.map((event) => ({
      id: event.id,
      type: event.type,
      label: EVENT_LABELS[event.type],
      date: formatCivilDate(civilDate(timeZone, event.occurredAt), timeZone),
      time: formatClock(event.occurredAt, timeZone),
      when: dateTimeLocalValue(timeZone, event.occurredAt),
      context: event.context,
      intensity: event.intensity,
    })),
  };
}
