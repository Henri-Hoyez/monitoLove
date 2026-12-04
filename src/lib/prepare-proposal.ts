import "server-only";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { calendarLink, ICLOUD_CALDAV_SERVER } from "@/lib/calendar-config";
import { connectCalDav, readBusyDay } from "@/lib/caldav";
import { addCivilDays, civilDate } from "@/lib/civil-time";
import { parseWindowFields, planDay, storeEvent, type PlanAction } from "@/lib/planner";
import { getPrisma } from "@/lib/prisma";
import { sendUserPush } from "@/lib/push";
import { PROPOSAL_BODY } from "@/lib/reminder-clock";
import type { RuleDefinition } from "@/lib/rule-model";
import { loadDayFacts } from "@/lib/rules-data";
import { evaluateRules } from "@/lib/rules-engine";
import { decryptSecret } from "@/lib/secret";

export type PrepareOutcome =
  | { status: "created"; message: string }
  | { status: "written"; message: string }
  | { status: "ready"; message: string }
  | { status: "empty"; message: string }
  | { status: "failed"; message: string };

function asParams(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function planActionFromRule(rule: {
  id: string;
  name: string;
  actionType: PlanAction["actionType"];
  actionParams: unknown;
}): PlanAction {
  const params = asParams(rule.actionParams);
  return {
    ruleId: rule.id,
    ruleName: rule.name,
    actionType: rule.actionType,
    deltaMinutes: typeof params.deltaMinutes === "number" ? params.deltaMinutes : undefined,
    slotMinutes: typeof params.slotDuration === "number" ? params.slotDuration : undefined,
    title: typeof params.title === "string" ? params.title : undefined,
  };
}

export async function createTomorrowProposal(
  userId: string,
  options: { replacePending: boolean },
): Promise<PrepareOutcome> {
  const prisma = getPrisma();
  const row = await prisma.userConfig.findUnique({ where: { id: userId } });
  if (!row) return { status: "failed", message: "Le compte est introuvable." };
  const tomorrow = addCivilDays(civilDate(row.timezone), 1);
  const applied = await prisma.scheduleProposal.findFirst({
    where: { userId, targetDate: tomorrow, status: "APPLIED" },
    select: { id: true },
  });
  if (applied) return { status: "written", message: "Demain est déjà écrit dans l'agenda." };
  if (!options.replacePending) {
    const pending = await prisma.scheduleProposal.findFirst({
      where: { userId, targetDate: tomorrow, status: "PENDING" },
      select: { id: true },
    });
    if (pending) return { status: "ready", message: "Une proposition est déjà prête pour demain." };
  }

  const rules = await prisma.rule.findMany({
    where: { userId, isActive: true },
    orderBy: { createdAt: "asc" },
  });
  const span = rules.reduce((max, rule) => Math.max(max, rule.windowDays), 1);
  const facts = await loadDayFacts(userId, row.timezone, span);
  const definitions: RuleDefinition[] = rules.map((rule) => ({
    id: rule.id,
    isActive: rule.isActive,
    evaluationType: rule.evaluationType,
    metric: rule.metric,
    operator: rule.operator,
    threshold: rule.threshold,
    windowDays: rule.windowDays,
  }));
  const matchedIds = new Set(
    evaluateRules({
      rules: definitions,
      days: facts.days,
      referenceDate: facts.referenceDate,
    })
      .filter((result) => result.matched)
      .map((result) => result.id),
  );
  const matched = rules.filter((rule) => matchedIds.has(rule.id));
  if (matched.length === 0) {
    return { status: "empty", message: "Aucune condition n'est remplie. Rien n'est proposé pour demain." };
  }

  const link = calendarLink(row);
  let busy = [] as { title: string; startMin: number; endMin: number }[];
  let calendarRead = false;
  if (link !== "none") {
    let password = "";
    try {
      password = decryptSecret(row.caldavAppPasswordEncrypted ?? "");
      const client = await connectCalDav({
        serverUrl: row.caldavUrl || ICLOUD_CALDAV_SERVER,
        username: row.caldavUsername ?? "",
        password,
      });
      password = "";
      const read = await readBusyDay(client, tomorrow, row.timezone);
      if (!read.ok) return { status: "failed", message: read.error };
      busy = read.events;
      calendarRead = true;
    } catch {
      password = "";
      return { status: "failed", message: "L'agenda n'a pas répondu. Rien n'est proposé par-dessus." };
    }
  }

  const plan = planDay({
    actions: matched.map(planActionFromRule),
    busy,
    transitionMinutes: row.defaultTransitionMinutes,
    workKeywords: row.workKeywords,
    calendarRead,
    workWindow: parseWindowFields(row.workWindowStart, row.workWindowEnd) ?? undefined,
    socialWindow: parseWindowFields(row.socialWindowStart, row.socialWindowEnd) ?? undefined,
  });
  if (!plan) {
    return { status: "empty", message: "Aucune condition n'est remplie. Rien n'est proposé pour demain." };
  }

  await prisma.scheduleProposal.deleteMany({
    where: { userId, targetDate: tomorrow, status: "PENDING" },
  });
  await prisma.scheduleProposal.create({
    data: {
      userId,
      targetDate: tomorrow,
      triggeredRules: plan.triggered as Prisma.InputJsonValue,
      summaryMessage: plan.summary,
      proposedEvents: plan.events.map((event) => storeEvent(tomorrow, event)) as Prisma.InputJsonValue,
      status: "PENDING",
    },
  });
  await sendUserPush(userId, {
    title: "MonitoLove",
    body: PROPOSAL_BODY,
    url: "/",
    tag: "monitolove-proposal",
  });
  revalidatePath("/");
  return { status: "created", message: PROPOSAL_BODY };
}
