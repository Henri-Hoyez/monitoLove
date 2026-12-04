import { haJson } from "@/app/api/v1/ha/shared";
import { userFromApiKey } from "@/lib/ha-auth";
import { applyMetricPayload } from "@/lib/journal";

export async function POST(request: Request) {
  const user = await userFromApiKey(request);
  if (!user) return haJson({ error: "Clé API refusée." }, 401);
  const text = await request.text();
  let body: unknown;
  try {
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return haJson({ error: "JSON illisible." }, 400);
  }
  const result = await applyMetricPayload(user.id, user.timezone, body);
  if (!result.ok) return haJson({ error: result.error }, 400);
  return haJson({ ok: true, date: result.date, eventId: result.eventId });
}
