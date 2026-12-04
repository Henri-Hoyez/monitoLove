import { addCivilDays, dateTimeLocalValue, isCivilDate, isTimeZone, zonedLocalToDate } from "@/lib/civil-time";
import type { BusyInterval, StoredEvent } from "@/lib/planner";

function unfold(ics: string): string {
  return ics.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n[ \t]/g, "");
}

function unescapeText(value: string): string {
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "\\" && index + 1 < value.length) {
      const next = value[index + 1];
      if (next === "n" || next === "N") out += "\n";
      else out += next;
      index += 1;
    } else {
      out += value[index];
    }
  }
  return out;
}

function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

type Property = { name: string; params: Record<string, string>; value: string };

function parseProperties(body: string): Property[] {
  const properties: Property[] = [];
  for (const line of body.split("\n")) {
    if (!line || line.startsWith("BEGIN:") || line.startsWith("END:")) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const [name, ...rawParams] = line.slice(0, separator).split(";");
    const params: Record<string, string> = {};
    for (const raw of rawParams) {
      const eq = raw.indexOf("=");
      if (eq < 0) continue;
      params[raw.slice(0, eq).toUpperCase()] = raw.slice(eq + 1).replace(/^"|"$/g, "");
    }
    properties.push({
      name: (name ?? "").toUpperCase(),
      params,
      value: unescapeText(line.slice(separator + 1)),
    });
  }
  return properties;
}

function civilFromBasic(value: string): string | null {
  if (!/^\d{8}/.test(value)) return null;
  const date = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  return isCivilDate(date) ? date : null;
}

function parseInstant(property: Property, timeZone: string): Date | null {
  const match = /^(\d{8})T(\d{6})(Z|[+-]\d{4})?$/.exec(property.value.trim());
  if (!match) return null;
  const date = civilFromBasic(match[1]);
  if (!date) return null;
  const hour = match[2].slice(0, 2);
  const minute = match[2].slice(2, 4);
  const second = match[2].slice(4, 6);
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 60) return null;
  const local = `${date}T${hour}:${minute}`;
  const mark = match[3];
  if (!mark) {
    const zone = property.params.TZID || timeZone;
    if (!isTimeZone(zone)) return null;
    try {
      const instant = zonedLocalToDate(local, zone);
      return Number(second) ? new Date(instant.getTime() + Number(second) * 1000) : instant;
    } catch {
      return null;
    }
  }
  if (mark === "Z") {
    return new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), Number(hour), Number(minute), Number(second)));
  }
  const sign = mark.startsWith("-") ? -1 : 1;
  const offset = sign * (Number(mark.slice(1, 3)) * 60 + Number(mark.slice(3, 5))) * 60_000;
  const utc = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    Number(hour),
    Number(minute),
    Number(second),
  );
  return new Date(utc - offset);
}

function addDuration(start: Date, duration: string): Date | null {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration);
  if (!match || ![match[1], match[2], match[3], match[4]].some(Boolean)) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return new Date(start.getTime() + (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000);
}

function clock(instant: Date, timeZone: string): { date: string; minutes: number } {
  const local = dateTimeLocalValue(timeZone, instant);
  const [date, time] = local.split("T");
  const [hour, minute] = time.split(":").map(Number);
  return { date, minutes: hour * 60 + minute };
}

function clipInstant(start: Date, end: Date, targetDate: string, timeZone: string): BusyInterval | null {
  if (end.getTime() <= start.getTime()) return null;
  const from = clock(start, timeZone);
  const to = clock(end, timeZone);
  if (from.date > targetDate || to.date < targetDate) return null;
  const startMin = from.date < targetDate ? 0 : from.minutes;
  const endMin = to.date > targetDate ? 24 * 60 : to.minutes;
  if (endMin <= startMin) return null;
  return { title: "", startMin, endMin };
}

export function parseDayEvents(
  ics: string,
  targetDate: string,
  timeZone: string,
): { ok: true; events: BusyInterval[] } | { ok: false } {
  if (!isCivilDate(targetDate) || !isTimeZone(timeZone)) return { ok: false };
  const events: BusyInterval[] = [];
  const source = unfold(ics);
  const blocks = source.matchAll(/BEGIN:VEVENT\n([\s\S]*?)\nEND:VEVENT/g);
  for (const block of blocks) {
    const properties = parseProperties(block[1] ?? "");
    const status = properties.find((property) => property.name === "STATUS")?.value.toUpperCase();
    const transparency = properties.find((property) => property.name === "TRANSP")?.value.toUpperCase();
    if (status === "CANCELLED" || transparency === "TRANSPARENT") continue;
    const startProp = properties.find((property) => property.name === "DTSTART");
    if (!startProp) return { ok: false };
    const title = properties.find((property) => property.name === "SUMMARY")?.value.trim() || "Sans titre";
    const isDate = startProp.params.VALUE === "DATE" || /^\d{8}$/.test(startProp.value.trim());
    if (isDate) {
      const startDate = civilFromBasic(startProp.value.trim());
      if (!startDate) return { ok: false };
      const endProp = properties.find((property) => property.name === "DTEND");
      const endDate = endProp ? civilFromBasic(endProp.value.trim()) : addCivilDays(startDate, 1);
      if (!endDate) return { ok: false };
      if (targetDate >= startDate && targetDate < endDate) {
        events.push({ title, startMin: 0, endMin: 24 * 60 });
      }
      continue;
    }
    const start = parseInstant(startProp, timeZone);
    if (!start) return { ok: false };
    const endProp = properties.find((property) => property.name === "DTEND");
    const duration = properties.find((property) => property.name === "DURATION")?.value.trim();
    let end: Date | null = null;
    if (endProp) end = parseInstant(endProp, timeZone);
    else if (duration) end = addDuration(start, duration);
    if (!end) return { ok: false };
    const clipped = clipInstant(start, end, targetDate, timeZone);
    if (!clipped) continue;
    events.push({ ...clipped, title });
  }
  return { ok: true, events };
}

function utcStamp(instant: Date): string {
  return instant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildEventCalendar(event: StoredEvent, timeZone: string, uid: string, now = new Date()): string {
  const start = zonedLocalToDate(event.start, timeZone);
  const end = zonedLocalToDate(event.end, timeZone);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MonitoLove//FR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return lines.join("\r\n");
}
