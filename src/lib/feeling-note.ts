export const FEELING_CONTEXT_MAX = 80;

export function cleanFeelingContext(
  raw: string | null | undefined,
): { context: string | null } | { error: string } {
  const context = (raw ?? "").trim().replace(/\s+/g, " ");
  if (context.length > FEELING_CONTEXT_MAX) {
    return { error: `${FEELING_CONTEXT_MAX} caractères au plus.` };
  }
  return { context: context || null };
}

export function feelingLine(time: string | null, label: string, context?: string | null): string {
  const head = time ? `${time} ${label}` : label;
  const note = context?.trim();
  return note ? `${head} · ${note}` : head;
}

export function parseFeelingLine(line: string): { time: string; label: string; context: string } {
  const timed = /^(\d{2}:\d{2}) (.*)$/.exec(line);
  const time = timed?.[1] ?? "";
  const rest = timed?.[2] ?? line;
  const split = rest.indexOf(" · ");
  if (split === -1) return { time, label: rest, context: "" };
  return { time, label: rest.slice(0, split), context: rest.slice(split + 3) };
}
