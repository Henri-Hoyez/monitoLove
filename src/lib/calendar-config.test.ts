import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calendarLink,
  parseCalendarUrl,
  parseServerUrl,
  parseTransitionMinutes,
  parseWorkKeywords,
} from "./calendar-config";

test("le serveur iCloud est proposé quand le champ est vide", () => {
  assert.equal(parseServerUrl("  "), "https://caldav.icloud.com");
  assert.equal(parseServerUrl("https://caldav.example.test/remote.php/dav"), "https://caldav.example.test");
  assert.equal(parseServerUrl("http://caldav.example.test"), null);
  assert.equal(parseServerUrl("https://user:secret@caldav.example.test"), null);
});

test("l'adresse d'un calendrier reste en https", () => {
  assert.equal(
    parseCalendarUrl("https://p12-caldav.icloud.com/123/calendars/home/"),
    "https://p12-caldav.icloud.com/123/calendars/home/",
  );
  assert.equal(parseCalendarUrl("javascript:alert(1)"), null);
});

test("les mots du travail se dédoublonnent", () => {
  assert.deepEqual(parseWorkKeywords(" Call, réunion, call "), ["Call", "réunion"]);
  assert.equal(parseWorkKeywords("a".repeat(41)), null);
});

test("le temps calme va de 0 à 120", () => {
  assert.equal(parseTransitionMinutes("0"), 0);
  assert.equal(parseTransitionMinutes("15"), 15);
  assert.equal(parseTransitionMinutes("121"), null);
});

test("le lien calendrier a trois états", () => {
  assert.equal(
    calendarLink({ caldavUsername: null, caldavAppPasswordEncrypted: null, caldavCalendarUrl: null }),
    "none",
  );
  assert.equal(
    calendarLink({ caldavUsername: "a", caldavAppPasswordEncrypted: "b", caldavCalendarUrl: null }),
    "partial",
  );
  assert.equal(
    calendarLink({ caldavUsername: "a", caldavAppPasswordEncrypted: "b", caldavCalendarUrl: "https://x" }),
    "ready",
  );
});
