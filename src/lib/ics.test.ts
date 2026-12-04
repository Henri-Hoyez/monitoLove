import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEventCalendar, parseDayEvents } from "./ics";
import { storeEvent } from "./planner";

test("un horaire écrit en UTC se relit à l'heure de Paris", () => {
  const stored = storeEvent("2026-12-04", {
    title: "Voir un proche",
    startMin: 8 * 60 + 15,
    endMin: 9 * 60 + 15,
    kind: "social",
  });
  const ics = buildEventCalendar(stored, "Europe/Paris", "uid-1", new Date("2026-12-03T12:00:00Z"));
  const parsed = parseDayEvents(ics, "2026-12-04", "Europe/Paris");
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.events, [
    { title: "Voir un proche", startMin: 8 * 60 + 15, endMin: 9 * 60 + 15 },
  ]);
});

test("lit un rendez-vous avec fuseau, ignore annulé et transparent, déplie le titre", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART;TZID=Europe/Paris:20261204T140000",
    "DTEND;TZID=Europe/Paris:20261204T153000",
    "SUMMARY:Long",
    " name",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "DTSTART;TZID=Europe/Paris:20261204T100000",
    "DTEND;TZID=Europe/Paris:20261204T110000",
    "SUMMARY:Annulé",
    "STATUS:CANCELLED",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "DTSTART;TZID=Europe/Paris:20261204T120000",
    "DTEND;TZID=Europe/Paris:20261204T123000",
    "SUMMARY:Libre",
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const parsed = parseDayEvents(ics, "2026-12-04", "Europe/Paris");
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.events, [{ title: "Longname", startMin: 14 * 60, endMin: 15 * 60 + 30 }]);
});

test("une journée entière occupe toute la plage", () => {
  const ics = [
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20261204",
    "DTEND;VALUE=DATE:20261205",
    "SUMMARY:Congé",
    "END:VEVENT",
  ].join("\n");
  const parsed = parseDayEvents(ics, "2026-12-04", "Europe/Paris");
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.events, [{ title: "Congé", startMin: 0, endMin: 24 * 60 }]);
});

test("une durée remplace une fin absente", () => {
  const ics = [
    "BEGIN:VEVENT",
    "DTSTART;TZID=Europe/Paris:20261204T080000",
    "DURATION:PT30M",
    "SUMMARY:Court",
    "END:VEVENT",
  ].join("\n");
  const parsed = parseDayEvents(ics, "2026-12-04", "Europe/Paris");
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.events, [{ title: "Court", startMin: 8 * 60, endMin: 8 * 60 + 30 }]);
});

test("un horaire illisible empêche de conclure", () => {
  const parsed = parseDayEvents("BEGIN:VEVENT\nDTSTART:nope\nEND:VEVENT\n", "2026-12-04", "Europe/Paris");
  assert.deepEqual(parsed, { ok: false });
});
