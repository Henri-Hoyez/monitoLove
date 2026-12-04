import { addCivilDays } from "@/lib/civil-time";
import type { ActionType } from "@/lib/rule-model";

export type MinuteWindow = { startMin: number; endMin: number };

export const DEFAULT_WORK_WINDOW: MinuteWindow = { startMin: 8 * 60, endMin: 18 * 60 };
export const DEFAULT_SOCIAL_WINDOW: MinuteWindow = { startMin: 18 * 60 + 30, endMin: 24 * 60 };

export type BusyInterval = {
  title: string;
  startMin: number;
  endMin: number;
};

export type PlanAction = {
  ruleId: string;
  ruleName: string;
  actionType: ActionType;
  deltaMinutes?: number;
  slotMinutes?: number;
  title?: string;
};

export type PlannedEvent = {
  title: string;
  startMin: number;
  endMin: number;
  kind: "work" | "social" | "calm" | "transition";
};

export type StoredEvent = {
  title: string;
  start: string;
  end: string;
  kind: PlannedEvent["kind"];
};

export type DayPlan = {
  events: PlannedEvent[];
  summary: string;
  triggered: { id: string; name: string }[];
};

const LOCAL_MINUTE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;
const KINDS = new Set<PlannedEvent["kind"]>(["work", "social", "calm", "transition"]);

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr-FR");
}

function matchesKeyword(title: string, keywords: string[]): boolean {
  const haystack = fold(title);
  return keywords.some((keyword) => {
    const needle = fold(keyword.trim());
    return needle.length > 0 && haystack.includes(needle);
  });
}

function overlaps(start: number, end: number, otherStart: number, otherEnd: number): boolean {
  return start < otherEnd && otherStart < end;
}

function occupied(intervals: BusyInterval[], window: MinuteWindow): [number, number][] {
  const spans = intervals
    .map(
      (item) =>
        [Math.max(item.startMin, window.startMin), Math.min(item.endMin, window.endMin)] as [number, number],
    )
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (!last || span[0] > last[1]) merged.push([span[0], span[1]]);
    else last[1] = Math.max(last[1], span[1]);
  }
  return merged;
}

function freeGaps(busy: BusyInterval[], window: MinuteWindow): [number, number][] {
  const gaps: [number, number][] = [];
  let cursor = window.startMin;
  for (const [start, end] of occupied(busy, window)) {
    if (start > cursor) gaps.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (cursor < window.endMin) gaps.push([cursor, window.endMin]);
  return gaps;
}

function workMinutesAlready(busy: BusyInterval[], keywords: string[], window: MinuteWindow): number {
  const work = busy.filter((item) => matchesKeyword(item.title, keywords));
  return occupied(work, window).reduce((total, [start, end]) => total + (end - start), 0);
}

function placeBlock(
  busy: BusyInterval[],
  block: { title: string; minutes: number; kind: PlannedEvent["kind"]; pad: number },
  window: MinuteWindow,
): PlannedEvent[] | null {
  const need = block.minutes + block.pad * 2;
  for (const [start, end] of freeGaps(busy, window)) {
    if (end - start < need) continue;
    const events: PlannedEvent[] = [];
    let cursor = start;
    if (block.pad > 0) {
      events.push({
        title: "Temps calme",
        startMin: cursor,
        endMin: cursor + block.pad,
        kind: "transition",
      });
      cursor += block.pad;
    }
    events.push({
      title: block.title,
      startMin: cursor,
      endMin: cursor + block.minutes,
      kind: block.kind,
    });
    cursor += block.minutes;
    if (block.pad > 0) {
      events.push({
        title: "Temps calme",
        startMin: cursor,
        endMin: cursor + block.pad,
        kind: "transition",
      });
    }
    return events;
  }
  return null;
}

function blockWindow(kind: PlannedEvent["kind"], work: MinuteWindow, social: MinuteWindow): MinuteWindow {
  return kind === "social" ? social : work;
}

function planConflicts(
  events: PlannedEvent[],
  busy: BusyInterval[],
  work: MinuteWindow,
  social: MinuteWindow,
): boolean {
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    const window = blockWindow(event.kind, work, social);
    if (event.startMin < window.startMin || event.endMin > window.endMin || event.endMin <= event.startMin) {
      return true;
    }
    for (const item of busy) {
      if (overlaps(event.startMin, event.endMin, item.startMin, item.endMin)) return true;
    }
    for (let other = index + 1; other < events.length; other += 1) {
      if (overlaps(event.startMin, event.endMin, events[other].startMin, events[other].endMin)) return true;
    }
  }
  return false;
}

function usableWindow(window: MinuteWindow | undefined, fallback: MinuteWindow): MinuteWindow {
  if (!window || window.endMin <= window.startMin || window.startMin < 0 || window.endMin > 24 * 60) {
    return fallback;
  }
  return window;
}

function formatRange(window: MinuteWindow): string {
  return `${formatMinute(window.startMin)} et ${formatMinute(window.endMin)}`;
}

function placedPhrase(events: PlannedEvent[], work: MinuteWindow, social: MinuteWindow): string {
  const bits: string[] = [];
  if (events.some((event) => event.kind === "work" || event.kind === "transition")) {
    bits.push(`le travail entre ${formatRange(work)}`);
  }
  if (events.some((event) => event.kind === "social")) {
    bits.push(`les temps avec quelqu'un entre ${formatRange(social)}`);
  }
  if (events.some((event) => event.kind === "calm")) {
    bits.push(`les temps calmes entre ${formatRange(work)}`);
  }
  if (bits.length === 0) return "Les horaires sont posés.";
  if (bits.length === 1) return `Les horaires sont posés pour ${bits[0]}.`;
  const last = bits[bits.length - 1];
  return `Les horaires sont posés pour ${bits.slice(0, -1).join(", ")} et ${last}.`;
}

export function planDay(input: {
  actions: PlanAction[];
  busy: BusyInterval[];
  transitionMinutes: number;
  workKeywords: string[];
  calendarRead: boolean;
  workWindow?: MinuteWindow;
  socialWindow?: MinuteWindow;
}): DayPlan | null {
  if (input.actions.length === 0) return null;
  const transition = Number.isInteger(input.transitionMinutes)
    ? Math.min(120, Math.max(0, input.transitionMinutes))
    : 15;
  const notes: string[] = [];
  let delta = 0;
  let sawWork = false;
  for (const action of input.actions) {
    if (action.actionType !== "INCREASE_WORK" && action.actionType !== "REDUCE_WORK") continue;
    const deltaMinutes = action.deltaMinutes;
    if (
      typeof deltaMinutes !== "number" ||
      !Number.isInteger(deltaMinutes) ||
      deltaMinutes === 0 ||
      Math.abs(deltaMinutes) > 720
    ) {
      continue;
    }
    sawWork = true;
    delta += deltaMinutes;
  }
  const workWindow = usableWindow(input.workWindow, DEFAULT_WORK_WINDOW);
  const socialWindow = usableWindow(input.socialWindow, DEFAULT_SOCIAL_WINDOW);
  const covered = workMinutesAlready(input.busy, input.workKeywords, workWindow);
  const toPlace = delta > 0 ? Math.max(0, delta - covered) : 0;
  if (sawWork && delta > 0 && toPlace === 0) {
    notes.push(`Le travail déjà noté couvre les ${delta} min demandées.`);
  } else if (sawWork && delta > 0 && covered > 0) {
    notes.push(`Le travail déjà noté compte pour ${covered} min.`);
  } else if (sawWork && delta <= 0) {
    notes.push("Aucun temps de travail n'est ajouté.");
  }

  const blocks: { title: string; minutes: number; kind: PlannedEvent["kind"]; pad: number }[] = [];
  if (toPlace > 0) {
    blocks.push({ title: "Travail", minutes: toPlace, kind: "work", pad: transition });
  }
  for (const action of input.actions) {
    if (action.actionType === "NOTIFY_ONLY") {
      notes.push(`« ${action.ruleName} » est remplie. Rien n'est ajouté pour elle.`);
      continue;
    }
    if (action.actionType !== "ADD_SOCIAL_SLOT" && action.actionType !== "ADD_CALM_SLOT") continue;
    const title = action.title?.trim() ?? "";
    const minutes = action.slotMinutes;
    if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 15 || minutes > 240 || !title) {
      notes.push(`L'action de « ${action.ruleName} » n'est pas lisible.`);
      continue;
    }
    blocks.push({
      title,
      minutes,
      kind: action.actionType === "ADD_SOCIAL_SLOT" ? "social" : "calm",
      pad: 0,
    });
  }

  const busy = input.busy.map((item) => ({ ...item }));
  const events: PlannedEvent[] = [];
  for (const block of blocks) {
    const placed = placeBlock(busy, block, blockWindow(block.kind, workWindow, socialWindow));
    if (!placed) {
      notes.push(
        block.kind === "work"
          ? "Le temps de travail ne rentre pas dans un créneau libre avec les temps calmes."
          : `« ${block.title} » ne rentre pas dans un créneau libre.`,
      );
      continue;
    }
    events.push(...placed);
    for (const item of placed) busy.push({ title: item.title, startMin: item.startMin, endMin: item.endMin });
  }

  if (planConflicts(events, input.busy, workWindow, socialWindow)) {
    events.length = 0;
    notes.push("Les horaires n'ont pas pu être posés sans chevauchement.");
  }

  const lead = input.calendarRead
    ? "Les rendez-vous déjà présents restent en place."
    : events.length > 0
      ? `L'agenda Apple n'est pas relié. ${placedPhrase(events, workWindow, socialWindow)}`
      : "L'agenda Apple n'est pas relié.";

  return {
    events,
    summary: [lead, ...notes].join(" "),
    triggered: input.actions.map((action) => ({ id: action.ruleId, name: action.ruleName })),
  };
}

function hhmm(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function formatMinute(minutes: number): string {
  if (minutes <= 0 || minutes >= 24 * 60) return "minuit";
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  if (minute === 0) return `${hour} h`;
  return `${hour} h ${String(minute).padStart(2, "0")}`;
}

const CLOCK = /^(\d{2}):(\d{2})(?::\d{2})?$/;

export function parseWindowFields(startRaw: string, endRaw: string): MinuteWindow | null {
  const startMin = parseClock(startRaw, "start");
  const endMin = parseClock(endRaw, "end");
  if (startMin == null || endMin == null || endMin <= startMin || startMin >= 24 * 60) return null;
  return { startMin, endMin };
}

function parseClock(raw: string, role: "start" | "end"): number | null {
  const trimmed = raw.trim();
  const match = CLOCK.exec(trimmed);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > 23) return null;
  if (role === "end" && hour === 0 && minute === 0) return 24 * 60;
  return hour * 60 + minute;
}

export function clockField(minutes: number): string {
  if (minutes >= 24 * 60) return "00:00";
  return hhmm(minutes);
}

function localStamp(date: string, minutes: number): string {
  if (minutes >= 24 * 60) return `${addCivilDays(date, 1)}T00:00`;
  return `${date}T${hhmm(minutes)}`;
}

export function storeEvent(date: string, event: PlannedEvent): StoredEvent {
  return {
    title: event.title,
    start: localStamp(date, event.startMin),
    end: localStamp(date, event.endMin),
    kind: event.kind,
  };
}

export function eventSpan(start: string, end: string): { startMin: number; endMin: number } | null {
  const startMatch = LOCAL_MINUTE.exec(start);
  const endMatch = LOCAL_MINUTE.exec(end);
  if (!startMatch || !endMatch) return null;
  const startMin = Number(startMatch[2]) * 60 + Number(startMatch[3]);
  const endMin = Number(endMatch[2]) * 60 + Number(endMatch[3]);
  if (endMatch[1] === startMatch[1] && endMin > startMin) return { startMin, endMin };
  if (end === `${addCivilDays(startMatch[1], 1)}T00:00`) return { startMin, endMin: 24 * 60 };
  return null;
}

export function readStoredEvents(value: unknown): StoredEvent[] {
  if (!Array.isArray(value)) return [];
  const events: StoredEvent[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.title !== "string" || !row.title.trim()) continue;
    if (typeof row.start !== "string" || typeof row.end !== "string") continue;
    if (!eventSpan(row.start, row.end)) continue;
    if (typeof row.kind !== "string" || !KINDS.has(row.kind as PlannedEvent["kind"])) continue;
    events.push({
      title: row.title.trim(),
      start: row.start,
      end: row.end,
      kind: row.kind as PlannedEvent["kind"],
    });
  }
  return events;
}

export function formatStoredLine(event: StoredEvent): string {
  const span = eventSpan(event.start, event.end);
  if (!span) return event.title;
  return `${formatMinute(span.startMin)} – ${formatMinute(span.endMin)} · ${event.title}`;
}
