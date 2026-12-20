export const MOODS = [
  { value: 1, label: "Très bas", glyph: "😞", color: "#C46A78" },
  { value: 2, label: "Bas", glyph: "🙁", color: "#D4926A" },
  { value: 3, label: "Neutre", glyph: "😐", color: "#C6A15A" },
  { value: 4, label: "Bien", glyph: "🙂", color: "#6EAA86" },
  { value: 5, label: "Très bien", glyph: "😊", color: "#3E9A8C" },
] as const;

export type MoodValue = (typeof MOODS)[number]["value"];

export type MoodNote = {
  id: string;
  mood: MoodValue;
  time: string | null;
  context: string | null;
};

export function isMood(value: number): value is MoodValue {
  return MOODS.some((mood) => mood.value === value);
}

export function moodByValue(value: number | null | undefined) {
  return MOODS.find((mood) => mood.value === value) ?? null;
}

/** Place l'humeur sur l'échelle 1–10 du graphique, du bas vers le haut. */
export function moodChartValue(value: number | null | undefined): number | null {
  const mood = moodByValue(value);
  return mood ? mood.value * 2 : null;
}

export function sortMoodNotes(notes: MoodNote[]): MoodNote[] {
  return [...notes].sort(
    (a, b) => (a.time ?? "").localeCompare(b.time ?? "") || a.mood - b.mood,
  );
}

export function moodLine(time: string | null, label: string, context?: string | null): string {
  const head = time ? `${time} ${label}` : label;
  const note = context?.trim();
  return note ? `${head} · ${note}` : head;
}

export function lastMoodValue(notes: Array<{ mood: number; occurredAt: Date }>): number | null {
  if (notes.length === 0) return null;
  const latest = [...notes].sort(
    (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
  ).at(-1);
  return latest && isMood(latest.mood) ? latest.mood : null;
}
