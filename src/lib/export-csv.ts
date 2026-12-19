import { ACTIVITY_CATEGORY_LABELS } from "@/lib/activity-types";
import type { HistorySnapshot } from "@/lib/history-types";
import { moodByValue } from "@/lib/mood";

function cell(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${guarded.replaceAll('"', '""')}"`;
}

function line(values: Array<string | number | null>): string {
  return values.map((value) => cell(value == null ? "" : String(value))).join(";");
}

export function historyToCsv(snapshot: HistorySnapshot): string {
  const rows = [
    line(["section", "date", "heure", "indicateur", "valeur", "contexte", "intensite"]),
  ];
  for (const point of [...snapshot.points].reverse()) {
    const metrics: Array<[string, string | number | null]> = [
      ["energie", point.energy],
      ["etat_psychique", point.mental],
      ["etat_physique", point.physical],
      ["qualite_sommeil", point.sleep],
      ["humeur", moodByValue(point.mood)?.label ?? null],
      ["reveil", point.wake],
      ["coucher", point.sleepTime],
      ["notes", point.notes],
    ];
    for (const [name, value] of metrics) {
      if (value == null || value === "") continue;
      rows.push(line(["jour", point.date, "", name, value, "", ""]));
    }
    for (const emotion of point.emotions) {
      const timed = /^(\d{2}:\d{2}) (.*)$/.exec(emotion);
      rows.push(line(["emotion", point.date, timed?.[1] ?? "", "emotion", timed?.[2] ?? emotion, "", ""]));
    }
    for (const answer of point.answers) {
      rows.push(line(["question", point.date, "", answer.label, answer.value, "", ""]));
    }
    for (const activity of point.activities) {
      rows.push(
        line([
          "activite",
          point.date,
          "",
          activity.name,
          activity.minutes,
          ACTIVITY_CATEGORY_LABELS[activity.category],
          "",
        ]),
      );
    }
  }
  for (const event of snapshot.events) {
    rows.push(
      line([
        "evenement",
        event.date,
        event.time,
        event.label,
        "",
        event.context,
        event.intensity,
      ]),
    );
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
