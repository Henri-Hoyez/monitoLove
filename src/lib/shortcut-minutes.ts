export function addedMinutes(
  current: number | null,
  extra: number,
): { minutes: number; applied: number } | { error: string } {
  if (!Number.isInteger(extra) || extra < 1 || extra > 180) {
    return { error: "Les minutes vont de 1 à 180." };
  }
  const base = current ?? 0;
  if (base >= 1440) return { minutes: 1440, applied: 0 };
  const minutes = Math.min(1440, base + extra);
  return { minutes, applied: minutes - base };
}
