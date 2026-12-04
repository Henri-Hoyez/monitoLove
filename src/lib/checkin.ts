export const CHECKIN_NAME_LIMIT = 40;
export const CHECKIN_MAX = 20;
export const CHECKIN_COUNT_MAX = 99;

export const BUILTIN_METRICS = [
  { builtin: "ENERGY", label: "Énergie", kind: "SCALE", position: 0 },
  { builtin: "MENTAL", label: "État psychique", kind: "SCALE", position: 1 },
  { builtin: "PHYSICAL", label: "État physique", kind: "SCALE", position: 2 },
  { builtin: "SLEEP", label: "Qualité du sommeil", kind: "SCALE", position: 3 },
] as const;

export type CheckinKind = "SCALE" | "BOOLEAN" | "COUNTER";
export type CheckinBuiltin = (typeof BUILTIN_METRICS)[number]["builtin"];

export type CheckinItem = {
  id: string;
  label: string;
  kind: CheckinKind;
  builtin: CheckinBuiltin | null;
  enabled: boolean;
  position: number;
  scale: number | null;
  bool: boolean | null;
};

const SCORE_FIELDS = {
  ENERGY: "energyLevel",
  MENTAL: "mentalState",
  PHYSICAL: "physicalState",
  SLEEP: "sleepQuality",
} as const;

export type BuiltinScoreField = (typeof SCORE_FIELDS)[CheckinBuiltin];

export function checkinNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");
}

export function cleanCheckinLabel(raw: string): { label: string; nameKey: string } | { error: string } {
  const label = raw.trim().replace(/\s+/g, " ");
  if (!label) return { error: "Indiquez un nom." };
  if (label.length > CHECKIN_NAME_LIMIT) return { error: `${CHECKIN_NAME_LIMIT} caractères au plus.` };
  return { label, nameKey: checkinNameKey(label) };
}

export function parseCheckinKind(raw: string): CheckinKind | null {
  if (raw === "SCALE" || raw === "BOOLEAN" || raw === "COUNTER") return raw;
  return null;
}

export function checkinKindLabel(kind: CheckinKind): string {
  if (kind === "BOOLEAN") return "Oui ou non";
  if (kind === "COUNTER") return "Compteur";
  return "Note de 1 à 10";
}

export function stepCheckinCount(current: number | null, delta: -1 | 1): number | null {
  const base = current ?? 0;
  if (delta === -1 && base === 0) return current == null ? 0 : null;
  const next = base + delta;
  if (!Number.isInteger(next) || next < 0 || next > CHECKIN_COUNT_MAX) return null;
  return next;
}

export function builtinScoreField(builtin: CheckinBuiltin): BuiltinScoreField {
  return SCORE_FIELDS[builtin];
}

export function isCheckinBuiltin(value: string | null | undefined): value is CheckinBuiltin {
  return value === "ENERGY" || value === "MENTAL" || value === "PHYSICAL" || value === "SLEEP";
}

export function formatCheckinAnswer(
  kind: CheckinKind,
  scale: number | null,
  bool: boolean | null,
): string | null {
  if (kind === "BOOLEAN") {
    if (bool == null) return null;
    return bool ? "oui" : "non";
  }
  if (scale == null) return null;
  return String(scale);
}

export function checkinAnswered(input: {
  kind: CheckinKind;
  builtin: CheckinBuiltin | null;
  scale: number | null;
  bool: boolean | null;
  builtinScore: number | null;
}): boolean {
  if (input.builtin) return input.builtinScore != null;
  if (input.kind === "BOOLEAN") return input.bool != null;
  return input.scale != null;
}

export function checkinIncomplete(answered: boolean[]): boolean {
  return answered.some((item) => !item);
}
