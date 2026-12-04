import "server-only";

import { checkinAnswerFlags } from "@/lib/checkin-data";
import { checkinIncomplete } from "@/lib/checkin";
import { civilClock } from "@/lib/civil-time";
import { getPrisma } from "@/lib/prisma";
import { createTomorrowProposal, type PrepareOutcome } from "@/lib/prepare-proposal";
import { sendUserPush } from "@/lib/push";
import {
  dailyRunMessage,
  EVENING_BODY,
  jobsForClock,
  MORNING_BODY,
  type EvaluationMark,
  type ReminderMark,
} from "@/lib/reminder-clock";

function evaluationMark(outcome: PrepareOutcome): EvaluationMark {
  if (outcome.status === "failed") return "failed";
  return outcome.status;
}

export type DailyJobResult = { message: string; failed: boolean };

export async function runDailyJobs(options?: {
  now?: Date;
  manualUserId?: string;
}): Promise<DailyJobResult> {
  const now = options?.now ?? new Date();
  const prisma = getPrisma();
  const users = await prisma.userConfig.findMany({
    where: options?.manualUserId ? { id: options.manualUserId } : undefined,
    select: {
      id: true,
      timezone: true,
      morningReminderLocalTime: true,
      eveningReminderLocalTime: true,
      evaluationLocalTime: true,
      lastMorningReminderDate: true,
      lastEveningReminderDate: true,
      lastEvaluationDate: true,
    },
  });
  if (users.length === 0) return { message: "Le compte est introuvable.", failed: true };

  const messages: string[] = [];
  let failed = false;
  for (const user of users) {
    const clock = civilClock(user.timezone, now);
    const jobs = jobsForClock({
      today: clock.date,
      nowMinutes: clock.minutes,
      morning: user.morningReminderLocalTime,
      evening: user.eveningReminderLocalTime,
      evaluation: user.evaluationLocalTime,
      lastMorning: user.lastMorningReminderDate,
      lastEvening: user.lastEveningReminderDate,
      lastEvaluation: user.lastEvaluationDate,
      forceEvaluation: Boolean(options?.manualUserId),
    });

    let morning: ReminderMark = "skipped";
    let evening: ReminderMark = "skipped";
    if (jobs.morning || jobs.evening) {
      const answered = await checkinAnswerFlags(user.id, clock.date);
      if (checkinIncomplete(answered)) {
        const eveningFirst = jobs.evening;
        await sendUserPush(user.id, {
          title: "MonitoLove",
          body: eveningFirst ? EVENING_BODY : MORNING_BODY,
          url: "/",
          tag: "monitolove-reminder",
        });
        if (eveningFirst) evening = "sent";
        else morning = "sent";
      } else {
        if (jobs.morning) morning = "complete";
        if (jobs.evening) evening = "complete";
      }
      await prisma.userConfig.update({
        where: { id: user.id },
        data: {
          ...(jobs.morning ? { lastMorningReminderDate: clock.date } : {}),
          ...(jobs.evening ? { lastEveningReminderDate: clock.date } : {}),
        },
      });
    }

    let evaluation: EvaluationMark = "skipped";
    let failure: string | undefined;
    if (jobs.evaluation) {
      const outcome = await createTomorrowProposal(user.id, { replacePending: false });
      evaluation = evaluationMark(outcome);
      if (outcome.status === "failed") {
        failed = true;
        failure = outcome.message;
      } else {
        await prisma.userConfig.update({
          where: { id: user.id },
          data: { lastEvaluationDate: clock.date },
        });
      }
    }

    messages.push(dailyRunMessage({ morning, evening, evaluation, failure }));
  }
  return { message: messages.join(" "), failed };
}
