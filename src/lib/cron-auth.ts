import { timingSafeEqual } from "node:crypto";

export function bearerMatches(header: string | null, secret: string): boolean {
  const match = /^Bearer\s+(\S+)\s*$/.exec(header ?? "");
  if (!match || !secret) return false;
  const actual = Buffer.from(match[1]);
  const expected = Buffer.from(secret);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
