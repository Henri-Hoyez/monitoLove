import assert from "node:assert/strict";
import { test } from "node:test";
import { dayHref, resolveViewedDay, writableDay } from "./day-view";

test("une journée passée reste lisible, une journée future revient à aujourd'hui", () => {
  assert.equal(resolveViewedDay("2026-12-19", "2026-12-20"), "2026-12-19");
  assert.equal(resolveViewedDay("2026-12-20", "2026-12-20"), "2026-12-20");
  assert.equal(resolveViewedDay("2026-12-21", "2026-12-20"), "2026-12-20");
  assert.equal(resolveViewedDay("19-12-2026", "2026-12-20"), "2026-12-20");
  assert.equal(resolveViewedDay(undefined, "2026-12-20"), "2026-12-20");
});

test("l'écriture refuse une journée future ou illisible", () => {
  assert.deepEqual(writableDay(undefined, "2026-12-20"), { date: "2026-12-20" });
  assert.deepEqual(writableDay("2026-12-19", "2026-12-20"), { date: "2026-12-19" });
  assert.deepEqual(writableDay("2026-12-21", "2026-12-20"), {
    error: "Cette journée n'est pas encore là.",
  });
  assert.deepEqual(writableDay("demain", "2026-12-20"), {
    error: "Cette journée n'est pas reconnue.",
  });
});

test("aujourd'hui reste sur la page sans paramètre", () => {
  assert.equal(dayHref("2026-12-20", "2026-12-20"), "/");
  assert.equal(dayHref("2026-12-19", "2026-12-20"), "/?jour=2026-12-19");
});
