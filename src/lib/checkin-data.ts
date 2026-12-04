import "server-only";

import type { CheckinBuiltin, CheckinKind } from "@/generated/prisma/client";
import {
  BUILTIN_METRICS,
  builtinScoreField,
  checkinAnswered,
  checkinNameKey,
  cleanCheckinLabel,
  formatCheckinAnswer,
  isCheckinBuiltin,
  parseCheckinKind,
  CHECKIN_COUNT_MAX,
  CHECKIN_MAX,
  type CheckinItem,
} from "@/lib/checkin";
import { recordDailyPatch } from "@/lib/journal";
import { getPrisma } from "@/lib/prisma";

type ScoreRow = {
  energyLevel: number | null;
  mentalState: number | null;
  physicalState: number | null;
  sleepQuality: number | null;
} | null;

function builtinScore(log: ScoreRow, builtin: CheckinBuiltin | null): number | null {
  if (!builtin || !log) return null;
  return log[builtinScoreField(builtin)] ?? null;
}

export async function ensureCheckinMetrics(userId: string): Promise<void> {
  const prisma = getPrisma();
  const existing = await prisma.checkinMetric.findMany({
    where: { userId },
    select: { builtin: true, position: true, nameKey: true },
  });
  if (existing.length === 0) {
    await prisma.checkinMetric.createMany({
      data: BUILTIN_METRICS.map((item) => ({
        userId,
        label: item.label,
        nameKey: checkinNameKey(item.label),
        kind: item.kind,
        builtin: item.builtin,
        position: item.position,
        enabled: true,
      })),
    });
    return;
  }
  const have = new Set(existing.map((row) => row.builtin).filter((value) => value != null));
  const keys = new Set(existing.map((row) => row.nameKey));
  let position = existing.reduce((max, row) => Math.max(max, row.position), -1);
  for (const item of BUILTIN_METRICS) {
    if (have.has(item.builtin)) continue;
    let nameKey = checkinNameKey(item.label);
    if (keys.has(nameKey)) nameKey = `${nameKey} ${item.builtin.toLocaleLowerCase("fr-FR")}`;
    position += 1;
    try {
      await prisma.checkinMetric.create({
        data: {
          userId,
          label: item.label,
          nameKey,
          kind: item.kind,
          builtin: item.builtin,
          position,
          enabled: true,
        },
      });
      keys.add(nameKey);
    } catch {
      // Une création parallèle a déjà posé cette question.
    }
  }
}

async function loadRows(userId: string, date: string) {
  await ensureCheckinMetrics(userId);
  const prisma = getPrisma();
  const [metrics, log, answers] = await Promise.all([
    prisma.checkinMetric.findMany({
      where: { userId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId, date } },
      select: { energyLevel: true, mentalState: true, physicalState: true, sleepQuality: true },
    }),
    prisma.checkinAnswer.findMany({
      where: { userId, date },
      select: { metricId: true, scaleValue: true, boolValue: true },
    }),
  ]);
  return { metrics, log, answers };
}

function toItem(
  metric: {
    id: string;
    label: string;
    kind: CheckinKind;
    builtin: CheckinBuiltin | null;
    enabled: boolean;
    position: number;
  },
  log: ScoreRow,
  answer: { scaleValue: number | null; boolValue: boolean | null } | undefined,
): CheckinItem {
  return {
    id: metric.id,
    label: metric.label,
    kind: metric.kind,
    builtin: metric.builtin,
    enabled: metric.enabled,
    position: metric.position,
    scale: metric.builtin ? builtinScore(log, metric.builtin) : (answer?.scaleValue ?? null),
    bool: answer?.boolValue ?? null,
  };
}

export async function listCheckinSettings(userId: string): Promise<CheckinItem[]> {
  const rows = await loadRows(userId, "1970-01-01");
  const byMetric = new Map(rows.answers.map((answer) => [answer.metricId, answer]));
  return rows.metrics.map((metric) => toItem(metric, rows.log, byMetric.get(metric.id)));
}

export async function listTodayCheckin(userId: string, date: string): Promise<CheckinItem[]> {
  const rows = await loadRows(userId, date);
  const byMetric = new Map(rows.answers.map((answer) => [answer.metricId, answer]));
  return rows.metrics
    .filter((metric) => metric.enabled)
    .map((metric) => toItem(metric, rows.log, byMetric.get(metric.id)));
}

export async function checkinAnswerFlags(userId: string, date: string): Promise<boolean[]> {
  const items = await listTodayCheckin(userId, date);
  return items.map((item) =>
    checkinAnswered({
      kind: item.kind,
      builtin: item.builtin,
      scale: item.scale,
      bool: item.bool,
      builtinScore: item.builtin ? item.scale : null,
    }),
  );
}

export async function answersByDate(
  userId: string,
  from: string,
  to: string,
): Promise<Map<string, { label: string; value: string; position: number }[]>> {
  const answers = await getPrisma().checkinAnswer.findMany({
    where: { userId, date: { gte: from, lte: to }, metric: { builtin: null } },
    include: { metric: { select: { label: true, kind: true, position: true } } },
    orderBy: { metric: { position: "asc" } },
  });
  const grouped = new Map<string, { label: string; value: string; position: number }[]>();
  for (const answer of answers) {
    const value = formatCheckinAnswer(answer.metric.kind, answer.scaleValue, answer.boolValue);
    if (!value) continue;
    const day = grouped.get(answer.date) ?? [];
    day.push({ label: answer.metric.label, value, position: answer.metric.position });
    grouped.set(answer.date, day);
  }
  for (const day of grouped.values()) day.sort((a, b) => a.position - b.position || a.label.localeCompare(b.label, "fr"));
  return grouped;
}

async function ownedMetric(userId: string, metricId: string) {
  return getPrisma().checkinMetric.findFirst({ where: { id: metricId, userId } });
}

export async function saveCheckinScale(
  userId: string,
  metricId: string,
  date: string,
  value: number,
): Promise<{ error: string } | { ok: true }> {
  if (!Number.isInteger(value) || value < 1 || value > 10) return { error: "Chaque note va de 1 à 10." };
  const metric = await ownedMetric(userId, metricId);
  if (!metric || metric.kind !== "SCALE") return { error: "Cette question n'est pas une note." };
  if (metric.builtin && isCheckinBuiltin(metric.builtin)) {
    await recordDailyPatch(userId, date, { [builtinScoreField(metric.builtin)]: value });
    return { ok: true };
  }
  await getPrisma().checkinAnswer.upsert({
    where: { metricId_date: { metricId, date } },
    create: { userId, metricId, date, scaleValue: value },
    update: { scaleValue: value, boolValue: null },
  });
  return { ok: true };
}

export async function saveCheckinCount(
  userId: string,
  metricId: string,
  date: string,
  value: number,
): Promise<{ error: string } | { ok: true }> {
  if (!Number.isInteger(value) || value < 0 || value > CHECKIN_COUNT_MAX) {
    return { error: "Un compteur va de 0 à 99." };
  }
  const metric = await ownedMetric(userId, metricId);
  if (!metric || metric.kind !== "COUNTER") return { error: "Cette question n'est pas un compteur." };
  await getPrisma().checkinAnswer.upsert({
    where: { metricId_date: { metricId, date } },
    create: { userId, metricId, date, scaleValue: value },
    update: { scaleValue: value, boolValue: null },
  });
  return { ok: true };
}

export async function saveCheckinBool(
  userId: string,
  metricId: string,
  date: string,
  value: boolean,
): Promise<{ error: string } | { ok: true }> {
  const metric = await ownedMetric(userId, metricId);
  if (!metric || metric.kind !== "BOOLEAN") return { error: "Cette question n'est pas un oui ou non." };
  await getPrisma().checkinAnswer.upsert({
    where: { metricId_date: { metricId, date } },
    create: { userId, metricId, date, boolValue: value },
    update: { boolValue: value, scaleValue: null },
  });
  return { ok: true };
}

export async function addCheckinMetric(
  userId: string,
  labelRaw: string,
  kindRaw: string,
): Promise<{ error: string } | { ok: true }> {
  const label = cleanCheckinLabel(labelRaw);
  if ("error" in label) return label;
  const kind = parseCheckinKind(kindRaw);
  if (!kind) return { error: "Choisissez une note, un oui ou non, ou un compteur." };
  await ensureCheckinMetrics(userId);
  const prisma = getPrisma();
  const existing = await prisma.checkinMetric.findMany({
    where: { userId },
    select: { position: true, nameKey: true },
  });
  if (existing.length >= CHECKIN_MAX) return { error: `${CHECKIN_MAX} questions au plus.` };
  if (existing.some((row) => row.nameKey === label.nameKey)) return { error: "Cette question existe déjà." };
  const position = existing.reduce((max, row) => Math.max(max, row.position), -1) + 1;
  await prisma.checkinMetric.create({
    data: { userId, label: label.label, nameKey: label.nameKey, kind, position, enabled: true },
  });
  return { ok: true };
}

export async function renameCheckinMetric(
  userId: string,
  metricId: string,
  labelRaw: string,
): Promise<{ error: string } | { ok: true }> {
  const label = cleanCheckinLabel(labelRaw);
  if ("error" in label) return label;
  const metric = await ownedMetric(userId, metricId);
  if (!metric) return { error: "Cette question est introuvable." };
  if (metric.nameKey === label.nameKey && metric.label === label.label) return { ok: true };
  const clash = await getPrisma().checkinMetric.findFirst({
    where: { userId, nameKey: label.nameKey, id: { not: metricId } },
    select: { id: true },
  });
  if (clash) return { error: "Cette question existe déjà." };
  await getPrisma().checkinMetric.update({
    where: { id: metricId },
    data: { label: label.label, nameKey: label.nameKey },
  });
  return { ok: true };
}

export async function setCheckinEnabled(
  userId: string,
  metricId: string,
  enabled: boolean,
): Promise<{ error: string } | { ok: true }> {
  const metric = await ownedMetric(userId, metricId);
  if (!metric) return { error: "Cette question est introuvable." };
  await getPrisma().checkinMetric.update({ where: { id: metricId }, data: { enabled } });
  return { ok: true };
}

export async function moveCheckinMetric(
  userId: string,
  metricId: string,
  direction: "up" | "down",
): Promise<{ error: string } | { ok: true }> {
  const prisma = getPrisma();
  const metrics = await prisma.checkinMetric.findMany({
    where: { userId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  });
  const index = metrics.findIndex((metric) => metric.id === metricId);
  const swap = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swap < 0 || swap >= metrics.length) return { ok: true };
  const next = [...metrics];
  const [moved] = next.splice(index, 1);
  if (!moved) return { ok: true };
  next.splice(swap, 0, moved);
  await prisma.$transaction(
    next.map((metric, position) =>
      prisma.checkinMetric.update({ where: { id: metric.id }, data: { position } }),
    ),
  );
  return { ok: true };
}

export async function removeCheckinMetric(
  userId: string,
  metricId: string,
): Promise<{ error: string } | { ok: true }> {
  const metric = await ownedMetric(userId, metricId);
  if (!metric) return { error: "Cette question est introuvable." };
  if (metric.builtin) return { error: "Cette question d'origine se masque, elle ne s'efface pas." };
  await getPrisma().checkinMetric.delete({ where: { id: metricId } });
  return { ok: true };
}
