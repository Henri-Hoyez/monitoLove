export const REMINDER_GRACE_MINUTES = 5;

export const MORNING_BODY = "Le check-in du matin est encore vide.";
export const EVENING_BODY = "Le check-in du jour est encore incomplet.";
export const PROPOSAL_BODY = "La proposition pour demain est prête.";

export type ReminderMark = "sent" | "complete" | "skipped";
export type EvaluationMark = "created" | "written" | "ready" | "empty" | "failed" | "skipped";

export function clockMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function isDue(
  nowMinutes: number,
  target: number | null,
  lastDate: string | null,
  today: string,
): boolean {
  if (target == null || lastDate === today) return false;
  const delta = nowMinutes - target;
  return delta >= 0 && delta < REMINDER_GRACE_MINUTES;
}

export function jobsForClock(input: {
  today: string;
  nowMinutes: number;
  morning: string | null;
  evening: string | null;
  evaluation: string | null;
  lastMorning: string | null;
  lastEvening: string | null;
  lastEvaluation: string | null;
  forceEvaluation?: boolean;
}): { morning: boolean; evening: boolean; evaluation: boolean } {
  return {
    morning: isDue(input.nowMinutes, clockMinutes(input.morning), input.lastMorning, input.today),
    evening: isDue(input.nowMinutes, clockMinutes(input.evening), input.lastEvening, input.today),
    evaluation:
      input.forceEvaluation === true ||
      isDue(input.nowMinutes, clockMinutes(input.evaluation), input.lastEvaluation, input.today),
  };
}

export function dailyRunMessage(input: {
  morning: ReminderMark;
  evening: ReminderMark;
  evaluation: EvaluationMark;
  failure?: string;
}): string {
  const parts: string[] = [];
  if (input.morning === "sent") parts.push("Le rappel du matin est parti.");
  if (input.evening === "sent") parts.push("Le rappel du soir est parti.");
  if (parts.length === 0 && (input.morning === "complete" || input.evening === "complete")) {
    parts.push("Le check-in est complet.");
  }
  if (input.evaluation === "created") parts.push(PROPOSAL_BODY);
  if (input.evaluation === "written") parts.push("Demain est déjà écrit dans l'agenda.");
  if (input.evaluation === "ready") parts.push("Une proposition est déjà prête pour demain.");
  if (input.evaluation === "empty") {
    parts.push("Aucune condition n'est remplie. Rien n'est proposé pour demain.");
  }
  if (input.evaluation === "failed") parts.push(input.failure || "L'évaluation n'a pas abouti.");
  if (parts.length === 0) return "Rien à cette heure.";
  return parts.join(" ");
}
