import { bearerMatches } from "@/lib/cron-auth";
import { runDailyJobs } from "@/lib/daily-job";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (!secret || secret.startsWith("change-me") || !bearerMatches(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Refusé." }, { status: 401 });
  }
  try {
    const result = await runDailyJobs();
    return Response.json({ ok: true, message: result.message });
  } catch {
    return Response.json({ error: "La vérification n'a pas abouti." }, { status: 500 });
  }
}
