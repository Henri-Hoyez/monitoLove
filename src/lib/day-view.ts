import { isCivilDate } from "@/lib/civil-time";

export function resolveViewedDay(raw: string | string[] | undefined, today: string): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !isCivilDate(value) || value > today) return today;
  return value;
}

export function writableDay(
  raw: string | undefined,
  today: string,
): { date: string } | { error: string } {
  if (raw == null || raw === "") return { date: today };
  if (!isCivilDate(raw)) return { error: "Cette journée n'est pas reconnue." };
  if (raw > today) return { error: "Cette journée n'est pas encore là." };
  return { date: raw };
}

export function dayHref(day: string, today: string): string {
  return day === today ? "/" : `/?jour=${day}`;
}
