const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_MINUTE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("fr-FR", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function isCivilDate(value: string): boolean {
  const match = CIVIL_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addCivilDays(date: string, days: number): string {
  const match = CIVIL_DATE.exec(date);
  if (!match) throw new Error("date illisible");
  const shifted = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
  return shifted.toISOString().slice(0, 10);
}

export function recentCivilDates(timeZone: string, days: number, instant = new Date()): string[] {
  const today = civilDate(timeZone, instant);
  const dates: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    dates.push(addCivilDays(today, -offset));
  }
  return dates;
}

type ZonedParts = {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
};

function partsInZone(timeZone: string, instant: Date): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour,
    minute: read("minute"),
    second: read("second"),
  };
}

export function civilDate(timeZone: string, instant = new Date()): string {
  const parts = partsInZone(timeZone, instant);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function civilClock(timeZone: string, instant = new Date()): { date: string; minutes: number } {
  const parts = partsInZone(timeZone, instant);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function dateTimeLocalValue(timeZone: string, instant = new Date()): string {
  const parts = partsInZone(timeZone, instant);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function zoneOffsetMs(timeZone: string, instant: Date): number {
  const parts = partsInZone(timeZone, instant);
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - instant.getTime();
}

export function zonedLocalToDate(local: string, timeZone: string): Date {
  const match = LOCAL_MINUTE.exec(local);
  if (!match) throw new Error("heure illisible");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (hour > 23 || minute > 59 || !isCivilDate(`${match[1]}-${match[2]}-${match[3]}`)) {
    throw new Error("heure illisible");
  }
  let utc = Date.UTC(year, month - 1, day, hour, minute);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    utc = Date.UTC(year, month - 1, day, hour, minute) - zoneOffsetMs(timeZone, new Date(utc));
  }
  return new Date(utc);
}

export function parseInstant(value: string, timeZone: string): Date | null {
  if (LOCAL_MINUTE.test(value)) {
    try {
      return zonedLocalToDate(value, timeZone);
    } catch {
      return null;
    }
  }
  if (!/[zZ]|[+-]\d{2}:\d{2}$/.test(value)) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatLongDate(timeZone: string, instant = new Date()): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(instant);
}

export function formatLongCivilDate(date: string, timeZone: string): string {
  return formatLongDate(timeZone, zonedLocalToDate(`${date}T12:00`, timeZone));
}

export function formatCivilDate(date: string, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone,
  }).format(zonedLocalToDate(`${date}T12:00`, timeZone));
}

export function clockValue(instant: Date, timeZone: string): string {
  const { minutes } = civilClock(timeZone, instant);
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function formatClock(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}
