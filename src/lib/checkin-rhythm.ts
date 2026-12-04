const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isClock(value: string): boolean {
  return CLOCK.test(value);
}

export type RhythmWrite = {
  day: "yesterday" | "today";
  field: "sleepTime" | "wakeTime";
  time: string | null;
};

function bedtimeDay(clock: string, wake: string | null): "yesterday" | "today" {
  if (wake) return clock > wake ? "yesterday" : "today";
  return clock >= "12:00" ? "yesterday" : "today";
}

export function rhythmWrites(input: {
  bed: string | null;
  wake: string | null;
  field: "bed" | "wake";
  next: string | null;
}): RhythmWrite[] {
  if (input.field === "wake") {
    if (input.next === input.wake) return [];
    return [{ day: "today", field: "wakeTime", time: input.next }];
  }
  if (input.next === input.bed) return [];
  if (!input.next) {
    if (!input.bed) return [];
    return [{ day: bedtimeDay(input.bed, input.wake), field: "sleepTime", time: null }];
  }
  const day = bedtimeDay(input.next, input.wake);
  const writes: RhythmWrite[] = [{ day, field: "sleepTime", time: input.next }];
  if (input.bed) {
    const previous = bedtimeDay(input.bed, input.wake);
    if (previous !== day) writes.push({ day: previous, field: "sleepTime", time: null });
  }
  return writes;
}

export function nightBounds(
  yesterdaySleep: Date | null,
  todaySleep: Date | null,
  todayWake: Date | null,
): { bed: Date | null; wake: Date | null } {
  const recorded = [yesterdaySleep, todaySleep].filter((value): value is Date => value != null);
  if (!todayWake) {
    const bed = recorded.sort((left, right) => right.getTime() - left.getTime())[0] ?? null;
    return { bed, wake: null };
  }
  const beforeWake = recorded.filter((value) => value.getTime() <= todayWake.getTime());
  const bed = beforeWake.sort((left, right) => right.getTime() - left.getTime())[0] ?? null;
  return { bed, wake: todayWake };
}
