import assert from "node:assert/strict";
import { test } from "node:test";
import { civilClock } from "./civil-time";
import { bearerMatches } from "./cron-auth";
import { parsePushSubscription, safePushPath } from "./push-subscription";
import { clockMinutes, dailyRunMessage, isDue, jobsForClock } from "./reminder-clock";

test("l'heure locale de Paris se lit en minutes", () => {
  const clock = civilClock("Europe/Paris", new Date("2026-12-03T20:00:00.000Z"));
  assert.deepEqual(clock, { date: "2026-12-03", minutes: 21 * 60 });
});

test("une heure due reste ouverte cinq minutes", () => {
  assert.equal(clockMinutes("21:00"), 21 * 60);
  assert.equal(clockMinutes("24:00"), null);
  assert.equal(clockMinutes(""), null);
  assert.equal(isDue(21 * 60, 21 * 60, null, "2026-12-03"), true);
  assert.equal(isDue(21 * 60 + 4, 21 * 60, null, "2026-12-03"), true);
  assert.equal(isDue(21 * 60 + 5, 21 * 60, null, "2026-12-03"), false);
  assert.equal(isDue(21 * 60 - 1, 21 * 60, null, "2026-12-03"), false);
  assert.equal(isDue(21 * 60, 21 * 60, "2026-12-03", "2026-12-03"), false);
});

test("le rappel coupé ne part pas, l'évaluation manuelle si", () => {
  const jobs = jobsForClock({
    today: "2026-12-03",
    nowMinutes: 17 * 60,
    morning: null,
    evening: "21:30",
    evaluation: "21:00",
    lastMorning: null,
    lastEvening: null,
    lastEvaluation: null,
    forceEvaluation: true,
  });
  assert.deepEqual(jobs, { morning: false, evening: false, evaluation: true });
});

test("le message du soir reste factuel", () => {
  assert.equal(
    dailyRunMessage({ morning: "skipped", evening: "skipped", evaluation: "skipped" }),
    "Rien à cette heure.",
  );
  assert.equal(
    dailyRunMessage({ morning: "complete", evening: "skipped", evaluation: "written" }),
    "Le check-in est complet. Demain est déjà écrit dans l'agenda.",
  );
  assert.equal(
    dailyRunMessage({
      morning: "skipped",
      evening: "sent",
      evaluation: "failed",
      failure: "L'agenda n'a pas répondu. Rien n'est proposé par-dessus.",
    }),
    "Le rappel du soir est parti. L'agenda n'a pas répondu. Rien n'est proposé par-dessus.",
  );
});

test("l'abonnement push refuse une adresse quelconque", () => {
  const keys = { p256dh: "a".repeat(20), auth: "b".repeat(16) };
  assert.deepEqual(
    parsePushSubscription({ endpoint: "https://web.push.apple.com/abc", keys }),
    { endpoint: "https://web.push.apple.com/abc", ...keys },
  );
  assert.equal(parsePushSubscription({ endpoint: "http://example.test/push", keys }), null);
  assert.equal(parsePushSubscription({ endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "court", auth: keys.auth } }), null);
  assert.equal(safePushPath("//exemple.fr"), "/");
  assert.equal(safePushPath("/parametres"), "/parametres");
});

test("le secret du planificateur se compare sans fuite de longueur", () => {
  assert.equal(bearerMatches("Bearer secret-local-123", "secret-local-123"), true);
  assert.equal(bearerMatches("Bearer autre-secret", "secret-local-123"), false);
  assert.equal(bearerMatches("Basic secret-local-123", "secret-local-123"), false);
  assert.equal(bearerMatches(null, "secret-local-123"), false);
});
