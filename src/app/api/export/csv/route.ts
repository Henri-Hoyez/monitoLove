import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { historyToCsv } from "@/lib/export-csv";
import { loadHistory, parseWindowDays } from "@/lib/history";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const days = parseWindowDays(new URL(request.url).searchParams.get("days") ?? undefined);
  const snapshot = await loadHistory(user.id, user.timezone, days);
  return new NextResponse(historyToCsv(snapshot), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="monitolove-${days}j.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
