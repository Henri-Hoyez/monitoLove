export const STARTER_EMOTIONS = [
  "Joie",
  "Anxiété",
  "Tristesse",
  "Colère",
  "Peur",
  "Calme",
  "Honte",
  "Fatigue",
  "Fierté",
  "Soulagement",
] as const;

export type EmotionChip = {
  name: string;
  nameKey: string;
  custom: boolean;
  selected: boolean;
};

export type EmotionNote = {
  id: string;
  name: string;
  nameKey: string;
  time: string;
  context: string | null;
};

export function sortEmotionNotes(notes: EmotionNote[]): EmotionNote[] {
  return [...notes].sort(
    (a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, "fr"),
  );
}

export function emotionClock(raw: string): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(raw);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return `${match[1]}:${match[2]}`;
}

const STARTER_KEYS = new Set(STARTER_EMOTIONS.map((name) => emotionNameKey(name)));

export function emotionNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");
}

export function cleanEmotionName(raw: string): { name: string; nameKey: string } | { error: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Indiquez un mot." };
  if (name.length > 40) return { error: "40 caractères au plus." };
  return { name, nameKey: emotionNameKey(name) };
}

export function isStarterEmotion(nameKey: string): boolean {
  return STARTER_KEYS.has(nameKey);
}

export function emotionBoard(
  stored: Array<{ name: string; nameKey: string }>,
  selectedKeys: ReadonlySet<string>,
): EmotionChip[] {
  const byKey = new Map(stored.map((item) => [item.nameKey, item]));
  const starters = STARTER_EMOTIONS.map((name) => {
    const nameKey = emotionNameKey(name);
    return {
      name: byKey.get(nameKey)?.name ?? name,
      nameKey,
      custom: false,
      selected: selectedKeys.has(nameKey),
    };
  });
  const extras = stored
    .filter((item) => !STARTER_KEYS.has(item.nameKey))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((item) => ({
      name: item.name,
      nameKey: item.nameKey,
      custom: true,
      selected: selectedKeys.has(item.nameKey),
    }));
  return [...starters, ...extras];
}
