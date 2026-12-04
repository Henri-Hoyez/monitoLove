import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  ActionType,
  ComparisonOperator,
  EvaluationType,
  RuleMetric,
} from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/lib/create-prisma";
import { BUILTIN_METRICS, checkinNameKey } from "../src/lib/checkin";
import { requiredEnv } from "../src/lib/env";

const exampleRules = [
  {
    name: "Un moment difficile aujourd'hui",
    description:
      "S'il y a eu au moins une idée suicidaire dans la journée, proposer demain un temps avec quelqu'un.",
    isActive: true,
    evaluationType: EvaluationType.INSTANT,
    metric: RuleMetric.SUICIDAL_IDEATION,
    operator: ComparisonOperator.EXISTS,
    threshold: 1,
    windowDays: 1,
    actionType: ActionType.ADD_SOCIAL_SLOT,
    actionParams: { slotDuration: 60, title: "Voir un proche" },
  },
  {
    name: "Énergie haute sur plusieurs jours",
    description:
      "Si l'énergie moyenne des cinq derniers jours atteint 7, proposer un peu plus de travail demain.",
    isActive: true,
    evaluationType: EvaluationType.TREND_AVERAGE,
    metric: RuleMetric.ENERGY,
    operator: ComparisonOperator.GTE,
    threshold: 7,
    windowDays: 5,
    actionType: ActionType.INCREASE_WORK,
    actionParams: { deltaMinutes: 60 },
  },
] as const;

async function main() {
  const email = requiredEnv("SEED_EMAIL").toLowerCase();
  const password = requiredEnv("SEED_PASSWORD");
  if (password.length < 8) {
    throw new Error("SEED_PASSWORD doit contenir au moins 8 caractères.");
  }

  const prisma = createPrismaClient();
  try {
    const existing = await prisma.userConfig.findFirst({
      orderBy: { createdAt: "asc" },
    });
    const user = existing
      ? existing
      : await prisma.userConfig.create({
          data: {
            email,
            passwordHash: await bcrypt.hash(password, 12),
            timezone: "Europe/Paris",
            defaultTransitionMinutes: 15,
            workKeywords: ["meeting", "réunion", "call"],
            evaluationLocalTime: "21:00",
            morningReminderLocalTime: "08:30",
            eveningReminderLocalTime: "21:30",
          },
        });

    for (const rule of exampleRules) {
      const found = await prisma.rule.findUnique({
        where: { userId_name: { userId: user.id, name: rule.name } },
        select: { id: true },
      });
      if (found) continue;
      await prisma.rule.create({
        data: {
          userId: user.id,
          name: rule.name,
          description: rule.description,
          isActive: rule.isActive,
          evaluationType: rule.evaluationType,
          metric: rule.metric,
          operator: rule.operator,
          threshold: rule.threshold,
          windowDays: rule.windowDays,
          actionType: rule.actionType,
          actionParams: rule.actionParams,
        },
      });
    }

    const metricCount = await prisma.checkinMetric.count({ where: { userId: user.id } });
    if (metricCount === 0) {
      await prisma.checkinMetric.createMany({
        data: BUILTIN_METRICS.map((item) => ({
          userId: user.id,
          label: item.label,
          nameKey: checkinNameKey(item.label),
          kind: item.kind,
          builtin: item.builtin,
          position: item.position,
          enabled: true,
        })),
      });
    }

    const ruleCount = await prisma.rule.count({ where: { userId: user.id } });
    console.log(`Compte ${user.email} prêt. Règles enregistrées : ${ruleCount}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
