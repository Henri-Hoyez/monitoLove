import type { ActivityCategory } from "@/lib/activity-types";

export const CALENDAR_MAX_MIN = 30;
export const CALENDAR_MAX_LIMIT = 12 * 60;

export function calendarFrame(
  category: ActivityCategory,
  framed: boolean,
  maxMinutes: number | null,
): { framed: boolean; maxMinutes: number | null } | { error: string } {
  if (category === "SUPPORT") {
    if (framed) return { error: "Une activité qui aide reste en dehors du calendrier." };
    return { framed: false, maxMinutes: null };
  }
  if (!framed) return { framed: false, maxMinutes: null };
  if (category === "REGULATION") return { framed: true, maxMinutes: null };
  if (maxMinutes == null) return { framed: true, maxMinutes: null };
  if (!Number.isInteger(maxMinutes) || maxMinutes < CALENDAR_MAX_MIN || maxMinutes > CALENDAR_MAX_LIMIT) {
    return { error: "Le maximum va de 30 minutes à 12 heures." };
  }
  return { framed: true, maxMinutes };
}
