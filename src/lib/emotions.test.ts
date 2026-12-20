import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanEmotionName, emotionBoard, emotionClock, emotionNameKey, sortEmotionNotes } from "./emotions";

test("joie et Joie désignent le même mot", () => {
  assert.equal(emotionNameKey("  Joie "), emotionNameKey("joie"));
  const cleaned = cleanEmotionName("  anxiété  ");
  assert.deepEqual(cleaned, { name: "anxiété", nameKey: "anxiété" });
});

test("un mot vide est refusé, un mot trop long aussi", () => {
  assert.deepEqual(cleanEmotionName("   "), { error: "Indiquez un mot." });
  assert.deepEqual(cleanEmotionName("a".repeat(41)), { error: "40 caractères au plus." });
});

test("l'heure d'une émotion est une heure de la journée", () => {
  assert.equal(emotionClock("09:05"), "09:05");
  assert.equal(emotionClock("24:00"), null);
  assert.equal(emotionClock("9:05"), null);
});

test("les notes se rangent de l'heure la plus tôt à la plus tardive", () => {
  const notes = sortEmotionNotes([
    { id: "b", name: "Joie", nameKey: "joie", time: "18:10", context: null },
    { id: "a", name: "Anxiété", nameKey: "anxiété", time: "09:05", context: null },
  ]);
  assert.deepEqual(
    notes.map((note) => note.time),
    ["09:05", "18:10"],
  );
});

test("les pistes restent en tête et un mot personnel se range après", () => {
  const board = emotionBoard(
    [
      { name: "Tendresse", nameKey: "tendresse" },
      { name: "joie", nameKey: "joie" },
    ],
    new Set(["joie", "tendresse"]),
  );
  assert.equal(board[0]?.name, "joie");
  assert.equal(board[0]?.custom, false);
  assert.equal(board[0]?.selected, true);
  assert.equal(board[1]?.name, "Anxiété");
  assert.equal(board.at(-1)?.name, "Tendresse");
  assert.equal(board.at(-1)?.custom, true);
  assert.equal(board.filter((chip) => chip.nameKey === "joie").length, 1);
});
