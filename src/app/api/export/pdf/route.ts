import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { historyToPdf } from "@/lib/export-pdf";
import { loadHistory, parseWindowDays } from "@/lib/history";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const days = parseWindowDays(new URL(request.url).searchParams.get("days") ?? undefined);
  const snapshot = await loadHistory(user.id, user.timezone, days);
  const pdf = await historyToPdf(snapshot, user.email);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="monitolove-${days}j.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
