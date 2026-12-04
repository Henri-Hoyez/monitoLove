export const ICLOUD_CALDAV_SERVER = "https://caldav.icloud.com";

export function parseServerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return ICLOUD_CALDAV_SERVER;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
  return url.origin;
}

export function parseCalendarUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
  url.hash = "";
  return url.href;
}

export function parseWorkKeywords(raw: string): string[] | null {
  const parts = raw
    .split(",")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (parts.length > 12 || parts.some((part) => part.length > 40)) return null;
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const part of parts) {
    const key = part.toLocaleLowerCase("fr-FR");
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(part);
  }
  return keywords;
}

export function parseTransitionMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (value > 120) return null;
  return value;
}

export function calendarLink(row: {
  caldavUsername: string | null;
  caldavAppPasswordEncrypted: string | null;
  caldavCalendarUrl: string | null;
}): "none" | "partial" | "ready" {
  if (!row.caldavUsername || !row.caldavAppPasswordEncrypted) return "none";
  if (!row.caldavCalendarUrl) return "partial";
  return "ready";
}
