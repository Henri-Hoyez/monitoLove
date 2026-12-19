import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanThoughtText,
  elbowRoute,
  facingSides,
  linkPlan,
  nearestSide,
  roundControls,
  sidePoint,
  thoughtRoute,
  thoughtId,
  resizeThoughtBox,
  thoughtDragBox,
  thoughtPoint,
  thoughtShape,
  thoughtSize,
  thoughtSide,
  thoughtTone,
  thoughtArrowTone,
} from "./thought-map";

test("une pensée a un texte court et une teinte connue", () => {
  assert.deepEqual(cleanThoughtText("  À garder  "), { text: "À garder" });
  assert.deepEqual(cleanThoughtText("   "), { error: "Écrivez la pensée." });
  assert.equal(thoughtTone("rose"), "rose");
  assert.equal(thoughtTone("red"), "red");
  assert.equal(thoughtTone("rouge"), null);
  assert.equal(thoughtArrowTone("plum"), "plum");
  assert.equal(thoughtArrowTone("red"), "red");
  assert.equal(thoughtArrowTone("rouge"), null);
  assert.equal(thoughtShape("round"), "round");
  assert.equal(thoughtShape("square"), "square");
  assert.equal(thoughtShape("diamond"), "diamond");
  assert.equal(thoughtShape("triangle"), null);
  assert.equal(thoughtPoint(12.26), 12.3);
  assert.equal(thoughtPoint(Number.NaN), null);
  assert.equal(thoughtId("not-an-id"), null);
});

test("une flèche relie deux pensées, dans un sens ou dans les deux", () => {
  const nodes = [{ id: "a" }, { id: "b" }];
  const one = [{ id: "ab", fromId: "a", toId: "b", both: false }];
  assert.deepEqual(linkPlan(nodes, [], "a", "a"), { error: "Une pensée ne se relie pas à elle-même." });
  assert.deepEqual(linkPlan(nodes, [], "a", "c"), { error: "La carte ne trouve pas cette pensée." });
  assert.deepEqual(linkPlan(nodes, [], "a", "b"), { action: "create" });
  assert.deepEqual(linkPlan(nodes, one, "a", "b"), { error: "Ce lien est déjà posé." });
  assert.deepEqual(linkPlan(nodes, one, "b", "a"), { action: "both", id: "ab" });
  assert.deepEqual(linkPlan(nodes, [{ id: "ab", fromId: "a", toId: "b", both: true }], "b", "a"), {
    error: "Ce lien est déjà posé.",
  });
  assert.equal(thoughtSide("left"), "left");
  assert.equal(thoughtSide("middle"), null);
  assert.deepEqual(facingSides(0, 0, 120, 10), { fromSide: "right", toSide: "left" });
  assert.equal(nearestSide(0, 0, 100, 100, 0, -40), "top");
  assert.deepEqual(sidePoint(0, 0, 100, 80, "bottom"), { x: 0, y: 40 });
  assert.equal(thoughtRoute("straight"), "straight");
  assert.equal(thoughtRoute("round"), "round");
  assert.equal(thoughtRoute("curve"), null);
  assert.deepEqual(roundControls({ x: 0, y: 0 }, "right", { x: 100, y: 0 }, "left"), {
    c1: { x: 42, y: 0 },
    c2: { x: 58, y: 0 },
  });
});

test("une flèche courte ne revient pas sur ses pas", () => {
  const points = elbowRoute({ x: 30.9, y: 80.9 }, "bottom", { x: 210.5, y: 115.8 }, "top");
  assert.deepEqual(points, [
    { x: 30.9, y: 80.9 },
    { x: 30.9, y: 98.35 },
    { x: 210.5, y: 98.35 },
    { x: 210.5, y: 115.8 },
  ]);
  for (let index = 2; index < points.length; index++) {
    const previous = { x: points[index - 1].x - points[index - 2].x, y: points[index - 1].y - points[index - 2].y };
    const next = { x: points[index].x - points[index - 1].x, y: points[index].y - points[index - 1].y };
    const collinear = Math.abs(previous.x * next.y - previous.y * next.x) < 0.01;
    const dot = previous.x * next.x + previous.y * next.y;
    assert.equal(collinear && dot < 0, false);
  }
});

test("le glissement donne la taille de la forme", () => {
  assert.equal(thoughtSize(120.24), 120.2);
  assert.equal(thoughtSize(12), null);
  assert.deepEqual(thoughtDragBox(10, 20, 130, 100), { x: 70, y: 60, w: 120, h: 80 });
  assert.deepEqual(thoughtDragBox(10, 20, 14, 22), { x: 46, y: 48, w: 72, h: 56 });
  assert.deepEqual(resizeThoughtBox({ left: 0, top: 0, right: 100, bottom: 80 }, "se", 160, 120), {
    x: 80,
    y: 60,
    w: 160,
    h: 120,
  });
});
