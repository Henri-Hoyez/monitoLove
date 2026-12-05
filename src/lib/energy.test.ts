import assert from "node:assert/strict";
import { test } from "node:test";
import { blendDayEnergy, carryEnergyLevels, energyEffect, energyLevel } from "./energy";

test("une journée sans donnée reste à 100", () => {
  assert.deepEqual(
    energyLevel([
      { label: "Énergie", kind: "scale", points: 16, value: null },
      { label: "Idée suicidaire", kind: "event", points: -50, value: null },
    ]),
    { level: 100, lines: [] },
  );
});

test("une note haute soutient et une note basse pèse, autour de 5 l'effet est nul", () => {
  assert.equal(Math.round(energyEffect("scale", 16, 10)), 16);
  assert.equal(Math.round(energyEffect("scale", 16, 1)), -16);
  assert.equal(Math.round(energyEffect("scale", 16, 5)), -2);
  assert.equal(Math.round(energyEffect("scale", 16, 6)), 2);
});

test("une idée forte fait plus baisser qu'une idée faible, et les deux s'ajoutent", () => {
  const day = energyLevel([
    { label: "Idée suicidaire", kind: "event", points: -50, value: 10 + 4 },
  ]);
  assert.equal(day.lines[0]?.effect, -70);
  assert.equal(day.level, 30);
});

test("un moment important suit sa puissance et le signe choisi", () => {
  const heavy = energyLevel([{ label: "Moment important", kind: "event", points: -20, value: 10 }]);
  const light = energyLevel([{ label: "Moment important", kind: "event", points: -20, value: 2 }]);
  assert.equal(heavy.level, 80);
  assert.equal(light.level, 96);
});

test("une activité se compte à l'heure et le résultat reste entre 0 et 100", () => {
  const work = energyLevel([{ label: "travail", kind: "hours", points: -4, value: 4 }]);
  assert.equal(work.lines[0]?.effect, -16);
  assert.equal(work.level, 84);
  const crushed = energyLevel([{ label: "Idée suicidaire", kind: "event", points: -50, value: 30 }]);
  assert.equal(crushed.level, 0);
  const full = energyLevel([{ label: "Marche", kind: "hours", points: 8, value: 3 }]);
  assert.equal(full.level, 100);
});

test("la veille et le jour se moyennent, et un premier jour reste seul", () => {
  assert.equal(blendDayEnergy(null, 40), 40);
  assert.equal(blendDayEnergy(40, 100), 70);
  assert.equal(blendDayEnergy(20, 20), 20);
  assert.equal(blendDayEnergy(100, 0), 50);
  assert.equal(blendDayEnergy(41, 100), 71);
  assert.deepEqual(
    carryEnergyLevels([40, 100, 100]).map((day) => day.level),
    [40, 70, 85],
  );
  assert.equal(carryEnergyLevels([40, 100])[1]?.yesterday, 40);
});

test("un compteur vide ne pèse pas, dix unités appliquent tous les points", () => {
  assert.equal(Math.round(energyEffect("counter", -8, 0)), 0);
  assert.equal(Math.round(energyEffect("counter", -8, 10)), -8);
  assert.equal(Math.round(energyEffect("counter", -8, 40)), -8);
  assert.equal(energyEffect("boolean", 6, 1), 6);
  assert.equal(energyEffect("boolean", 6, 0), -6);
});
