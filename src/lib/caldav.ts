import "server-only";

import { createDAVClient } from "tsdav";
import { ICLOUD_CALDAV_SERVER } from "@/lib/calendar-config";
import { addCivilDays, zonedLocalToDate } from "@/lib/civil-time";
import { buildEventCalendar, parseDayEvents } from "@/lib/ics";
import type { BusyInterval, StoredEvent } from "@/lib/planner";

type DavClient = Awaited<ReturnType<typeof createDAVClient>>;

export async function connectCalDav(input: {
  serverUrl: string;
  username: string;
  password: string;
}): Promise<DavClient> {
  return createDAVClient({
    serverUrl: input.serverUrl || ICLOUD_CALDAV_SERVER,
    credentials: { username: input.username, password: input.password },
    authMethod: "Basic",
    defaultAccountType: "caldav",
  });
}

export function calendarLabel(value: unknown, url: string): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object" && "_text" in value) {
    const text = (value as { _text?: unknown })._text;
    if (typeof text === "string" && text.trim()) return text.trim();
  }
  try {
    const segment = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    return decodeURIComponent(segment) || "Calendrier";
  } catch {
    return "Calendrier";
  }
}

export async function listCalendars(client: DavClient): Promise<{ name: string; url: string }[]> {
  const calendars = await client.fetchCalendars();
  return calendars
    .filter((calendar) => calendar.url.startsWith("https://"))
    .map((calendar) => ({
      url: calendar.url,
      name: calendarLabel(calendar.displayName, calendar.url),
    }));
}

export async function readBusyDay(
  client: DavClient,
  targetDate: string,
  timeZone: string,
): Promise<{ ok: true; events: BusyInterval[] } | { ok: false; error: string }> {
  let calendars: Awaited<ReturnType<DavClient["fetchCalendars"]>>;
  try {
    calendars = await client.fetchCalendars();
  } catch {
    return { ok: false, error: "L'agenda n'a pas répondu. Rien n'est proposé par-dessus." };
  }
  const start = zonedLocalToDate(`${targetDate}T00:00`, timeZone);
  const end = zonedLocalToDate(`${addCivilDays(targetDate, 1)}T00:00`, timeZone);
  const events: BusyInterval[] = [];
  for (const calendar of calendars) {
    if (!calendar.url.startsWith("https://")) continue;
    let objects: Awaited<ReturnType<DavClient["fetchCalendarObjects"]>>;
    try {
      objects = await client.fetchCalendarObjects({
        calendar,
        timeRange: { start: start.toISOString(), end: end.toISOString() },
        expand: true,
      });
    } catch {
      return { ok: false, error: "L'agenda n'a pas pu être lu. Rien n'est proposé par-dessus." };
    }
    for (const object of objects) {
      if (typeof object.data !== "string" || !object.data.includes("BEGIN:VEVENT")) {
        return { ok: false, error: "Un rendez-vous n'a pas pu être lu. Rien n'est proposé par-dessus." };
      }
      const parsed = parseDayEvents(object.data, targetDate, timeZone);
      if (!parsed.ok) {
        return { ok: false, error: "Un rendez-vous n'a pas pu être lu. Rien n'est proposé par-dessus." };
      }
      events.push(...parsed.events);
    }
  }
  return { ok: true, events };
}

function objectUrl(calendarUrl: string, filename: string): string {
  const base = calendarUrl.endsWith("/") ? calendarUrl : `${calendarUrl}/`;
  return new URL(filename, base).href;
}

export async function writeStoredEvents(input: {
  client: DavClient;
  calendarUrl: string;
  events: StoredEvent[];
  timeZone: string;
  proposalId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const written: string[] = [];
  try {
    for (let index = 0; index < input.events.length; index += 1) {
      const filename = `monitolove-${input.proposalId}-${index}.ics`;
      const response = await input.client.createCalendarObject({
        calendar: { url: input.calendarUrl },
        filename,
        iCalString: buildEventCalendar(
          input.events[index],
          input.timeZone,
          `monitolove-${input.proposalId}-${index}@monitolove.local`,
        ),
      });
      if (!response.ok) throw new Error("write");
      written.push(objectUrl(input.calendarUrl, filename));
    }
  } catch {
    let leftover = false;
    for (const url of written) {
      try {
        await input.client.deleteCalendarObject({ calendarObject: { url } });
      } catch {
        leftover = true;
      }
    }
    return {
      ok: false,
      error: leftover
        ? "L'écriture s'est interrompue. Vérifiez l'agenda avant de réessayer."
        : "L'agenda n'a pas accepté les horaires.",
    };
  }
  return { ok: true };
}
