import { NextResponse } from "next/server";
import { parseInstant } from "@/lib/civil-time";
import { userFromApiKey } from "@/lib/ha-auth";
import { recordInstant } from "@/lib/journal";

export function haJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function recordBoundary(
  request: Request,
  field: "wakeTime" | "sleepTime",
) {
  const user = await userFromApiKey(request);
  if (!user) return haJson({ error: "Clé API refusée." }, 401);
  const body = await readBody(request);
  if (body == null || typeof body !== "object" || Array.isArray(body)) {
    return haJson({ error: "JSON illisible." }, 400);
  }
  let at = new Date();
  if ("at" in body && body.at != null) {
    if (typeof body.at !== "string") return haJson({ error: "L'heure est illisible." }, 400);
    const parsed = parseInstant(body.at, user.timezone);
    if (!parsed) return haJson({ error: "L'heure est illisible." }, 400);
    at = parsed;
  }
  const date = await recordInstant(user.id, user.timezone, field, at);
  return haJson({ ok: true, date });
}
