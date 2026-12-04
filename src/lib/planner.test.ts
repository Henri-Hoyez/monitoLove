import assert from "node:assert/strict";
import { test } from "node:test";
import { formatStoredLine, parseWindowFields, planDay, readStoredEvents, storeEvent } from "./planner";

const keywords = ["meeting", "réunion", "call"];

test("un temps avec quelqu'un se pose à 18 h 30 sur une journée vide", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "social",
        ruleName: "Un moment difficile aujourd'hui",
        actionType: "ADD_SOCIAL_SLOT",
        slotMinutes: 60,
        title: "Voir un proche",
      },
    ],
    busy: [],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: false,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "L'agenda Apple n'est pas relié. Les horaires sont posés pour les temps avec quelqu'un entre 18 h 30 et minuit.",
  );
  assert.deepEqual(plan.events, [
    { title: "Voir un proche", startMin: 18 * 60 + 30, endMin: 19 * 60 + 30, kind: "social" },
  ]);
});

test("un bloc de travail est entouré de temps calmes", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Énergie haute",
        actionType: "INCREASE_WORK",
        deltaMinutes: 60,
      },
    ],
    busy: [],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  assert.equal(plan.summary, "Les rendez-vous déjà présents restent en place.");
  assert.deepEqual(plan.events, [
    { title: "Temps calme", startMin: 8 * 60, endMin: 8 * 60 + 15, kind: "transition" },
    { title: "Travail", startMin: 8 * 60 + 15, endMin: 9 * 60 + 15, kind: "work" },
    { title: "Temps calme", startMin: 9 * 60 + 15, endMin: 9 * 60 + 30, kind: "transition" },
  ]);
});

test("une réunion déjà notée couvre le travail demandé", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Énergie haute",
        actionType: "INCREASE_WORK",
        deltaMinutes: 60,
      },
    ],
    busy: [{ title: "Réunion équipe", startMin: 10 * 60, endMin: 11 * 60 }],
    transitionMinutes: 15,
    workKeywords: ["reunion"],
    calendarRead: true,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "Les rendez-vous déjà présents restent en place. Le travail déjà noté couvre les 60 min demandées.",
  );
  assert.deepEqual(plan.events, []);
});

test("le travail restant se pose avant le rendez-vous, avec ses temps calmes", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Énergie haute",
        actionType: "INCREASE_WORK",
        deltaMinutes: 90,
      },
    ],
    busy: [{ title: "Call client", startMin: 10 * 60, endMin: 11 * 60 }],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "Les rendez-vous déjà présents restent en place. Le travail déjà noté compte pour 60 min.",
  );
  assert.deepEqual(plan.events, [
    { title: "Temps calme", startMin: 8 * 60, endMin: 8 * 60 + 15, kind: "transition" },
    { title: "Travail", startMin: 8 * 60 + 15, endMin: 8 * 60 + 45, kind: "work" },
    { title: "Temps calme", startMin: 8 * 60 + 45, endMin: 9 * 60, kind: "transition" },
  ]);
});

test("un créneau évite un rendez-vous qui n'est pas du travail", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "social",
        ruleName: "Proche",
        actionType: "ADD_SOCIAL_SLOT",
        slotMinutes: 60,
        title: "Voir un proche",
      },
    ],
    busy: [{ title: "Dîner", startMin: 18 * 60 + 30, endMin: 19 * 60 + 30 }],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  assert.deepEqual(plan.events, [
    { title: "Voir un proche", startMin: 19 * 60 + 30, endMin: 20 * 60 + 30, kind: "social" },
  ]);
});

test("un créneau trop long reste non placé", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "social",
        ruleName: "Proche",
        actionType: "ADD_SOCIAL_SLOT",
        slotMinutes: 60,
        title: "Voir un proche",
      },
    ],
    busy: [{ title: "Soirée", startMin: 18 * 60 + 30, endMin: 23 * 60 + 30 }],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: false,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "L'agenda Apple n'est pas relié. « Voir un proche » ne rentre pas dans un créneau libre.",
  );
  assert.deepEqual(plan.events, []);
});

test("alléger le travail ne retire pas les rendez-vous", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "less",
        ruleName: "Alléger",
        actionType: "REDUCE_WORK",
        deltaMinutes: -60,
      },
    ],
    busy: [{ title: "Call", startMin: 9 * 60, endMin: 10 * 60 }],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "Les rendez-vous déjà présents restent en place. Aucun temps de travail n'est ajouté.",
  );
  assert.deepEqual(plan.events, []);
});

test("une règle seulement notée n'ajoute pas d'horaire", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "note",
        ruleName: "Veille",
        actionType: "NOTIFY_ONLY",
      },
    ],
    busy: [],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: false,
  });
  assert.ok(plan);
  assert.equal(
    plan.summary,
    "L'agenda Apple n'est pas relié. « Veille » est remplie. Rien n'est ajouté pour elle.",
  );
  assert.deepEqual(plan.events, []);
});

test("deux réunions qui se chevauchent ne sont comptées qu'une fois", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Énergie haute",
        actionType: "INCREASE_WORK",
        deltaMinutes: 90,
      },
    ],
    busy: [
      { title: "Call A", startMin: 8 * 60, endMin: 9 * 60 },
      { title: "Call B", startMin: 8 * 60 + 30, endMin: 9 * 60 + 30 },
    ],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  assert.match(plan.summary, /couvre les 90 min/);
  assert.deepEqual(plan.events, []);
});

test("aucun horaire ne chevauche un rendez-vous", () => {
  const busy = [
    { title: "Dentiste", startMin: 8 * 60 + 30, endMin: 9 * 60 + 30 },
    { title: "Call", startMin: 14 * 60, endMin: 15 * 60 },
  ];
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Travail",
        actionType: "INCREASE_WORK",
        deltaMinutes: 120,
      },
      {
        ruleId: "social",
        ruleName: "Proche",
        actionType: "ADD_SOCIAL_SLOT",
        slotMinutes: 45,
        title: "Voir un proche",
      },
    ],
    busy,
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: true,
  });
  assert.ok(plan);
  const spans = [...busy, ...plan.events.map((event) => ({ startMin: event.startMin, endMin: event.endMin }))];
  for (let index = 0; index < plan.events.length; index += 1) {
    const event = plan.events[index];
    assert.ok(event && event.startMin >= 8 * 60 && event.endMin <= 24 * 60);
    for (const item of busy) {
      assert.ok(event.endMin <= item.startMin || event.startMin >= item.endMin);
    }
    for (let other = index + 1; other < plan.events.length; other += 1) {
      const next = plan.events[other];
      assert.ok(event.endMin <= next.startMin || event.startMin >= next.endMin);
    }
  }
  assert.ok(spans.length > 0);
});

test("sans action, il n'y a pas de proposition", () => {
  assert.equal(
    planDay({
      actions: [],
      busy: [],
      transitionMinutes: 15,
      workKeywords: keywords,
      calendarRead: false,
    }),
    null,
  );
});

test("le travail ne déborde pas sur la plage des amis", () => {
  const plan = planDay({
    actions: [
      {
        ruleId: "work",
        ruleName: "Travail",
        actionType: "INCREASE_WORK",
        deltaMinutes: 60,
      },
      {
        ruleId: "social",
        ruleName: "Proche",
        actionType: "ADD_SOCIAL_SLOT",
        slotMinutes: 60,
        title: "Voir un proche",
      },
    ],
    busy: [{ title: "Journée", startMin: 8 * 60, endMin: 17 * 60 }],
    transitionMinutes: 15,
    workKeywords: keywords,
    calendarRead: false,
  });
  assert.ok(plan);
  assert.deepEqual(plan.events, [
    { title: "Voir un proche", startMin: 18 * 60 + 30, endMin: 19 * 60 + 30, kind: "social" },
  ]);
  assert.match(plan.summary, /ne rentre pas dans un créneau libre avec les temps calmes/);
});

test("minuit ferme la plage, et une fin à minuit passe au lendemain", () => {
  assert.deepEqual(parseWindowFields("18:30", "00:00"), { startMin: 18 * 60 + 30, endMin: 24 * 60 });
  assert.equal(parseWindowFields("18:00", "08:00"), null);
  const stored = storeEvent("2026-12-04", {
    title: "Voir un proche",
    startMin: 22 * 60,
    endMin: 24 * 60,
    kind: "social",
  });
  assert.equal(stored.end, "2026-12-05T00:00");
  assert.equal(formatStoredLine(stored), "22 h – minuit · Voir un proche");
  assert.deepEqual(readStoredEvents([stored]), [stored]);
});

test("les horaires enregistrés se relisent", () => {
  const stored = storeEvent("2026-12-04", {
    title: "Voir un proche",
    startMin: 8 * 60 + 15,
    endMin: 9 * 60,
    kind: "social",
  });
  assert.deepEqual(readStoredEvents([stored, { title: "Mauvais" }]), [stored]);
});
