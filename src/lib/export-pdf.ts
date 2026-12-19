import "server-only";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import { ACTIVITY_CATEGORY_LABELS } from "@/lib/activity-types";
import type { HistorySnapshot } from "@/lib/history-types";
import { moodByValue } from "@/lib/mood";

function pdfSafe(value: string): string {
  return value
    .replaceAll("\u2019", "'")
    .replaceAll("\u2018", "'")
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replaceAll("\u2026", "...")
    .replaceAll("\u0153", "oe")
    .replaceAll("\u0152", "OE")
    .replaceAll("\u00a0", " ")
    .replace(/[^\u0000-\u00ff]/g, "?");
}

export async function historyToPdf(snapshot: HistorySnapshot, email: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const margin = 48;
  let page = doc.addPage();
  let cursor = page.getHeight() - margin;

  const nextPage = () => {
    page = doc.addPage();
    cursor = page.getHeight() - margin;
  };

  const ensure = (height: number) => {
    if (cursor - height < margin) nextPage();
  };

  const text = (value: string, size: number, font: PDFFont) => {
    const width = page.getWidth() - margin * 2;
    const words = pdfSafe(value).split(/\s+/).filter(Boolean);
    let line = "";
    const lines: string[] = [];
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    if (lines.length === 0) lines.push("");
    for (const row of lines) {
      ensure(size + 4);
      page.drawText(row, { x: margin, y: cursor - size, size, font });
      cursor -= size + 4;
    }
  };

  const heading = (value: string) => {
    cursor -= 8;
    text(value, 14, bold);
    cursor -= 4;
  };

  text("MonitoLove", 18, bold);
  text(`Historique du ${snapshot.from} au ${snapshot.to}`, 12, regular);
  text(email, 10, regular);
  text("Événements du plus récent au plus ancien.", 10, regular);

  heading("Journal");
  const filled = snapshot.points.filter(
    (point) =>
      point.answers.length > 0 ||
      [
        point.energy,
        point.mental,
        point.physical,
        point.sleep,
        point.mood,
        point.activities.length,
        point.wake,
        point.sleepTime,
        point.notes,
      ].some((value) => value != null && value !== "") ||
      point.emotions.length > 0,
  );
  if (filled.length === 0) text("Aucune saisie sur cette période.", 11, regular);
  for (const point of [...filled].reverse()) {
    const bits = [
      point.energy != null ? `énergie ${point.energy}` : "",
      point.mental != null ? `psychique ${point.mental}` : "",
      point.physical != null ? `physique ${point.physical}` : "",
      point.sleep != null ? `sommeil ${point.sleep}` : "",
      moodByValue(point.mood) ? `humeur ${moodByValue(point.mood)?.label}` : "",
      point.emotions.length > 0 ? `émotions ${point.emotions.join(", ")}` : "",
      ...point.answers.map((answer) => `${answer.label} ${answer.value}`),
      ...point.activities.map(
        (activity) =>
          `${activity.name} ${activity.minutes} min, ${ACTIVITY_CATEGORY_LABELS[activity.category]}`,
      ),
      point.wake ? `réveil ${point.wake}` : "",
      point.sleepTime ? `coucher ${point.sleepTime}` : "",
    ].filter(Boolean);
    text(`${point.date} : ${bits.join(", ") || "note"}`, 11, regular);
    if (point.notes) text(point.notes, 10, regular);
  }

  heading("Événements");
  if (snapshot.events.length === 0) text("Aucun événement sur cette période.", 11, regular);
  for (const event of snapshot.events) {
    const intensity = event.intensity != null ? `, puissance ${event.intensity}` : "";
    text(`${event.date} ${event.time} - ${event.label}${intensity}`, 11, bold);
    if (event.context) text(event.context, 11, regular);
  }

  return doc.save();
}
