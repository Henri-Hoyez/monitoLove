export type WindowDays = 7 | 30;

export type HistoryEventType =
  | "SUICIDAL_IDEATION"
  | "IMPORTANT_MOMENT"
  | "SPORT"
  | "SOCIAL"
  | "OTHER";

export type HistoryActivity = {
  name: string;
  minutes: number;
  category: "COST" | "SUPPORT" | "REGULATION";
};

export type HistoryAnswer = {
  label: string;
  value: string;
};

export type HistoryPoint = {
  date: string;
  label: string;
  energy: number | null;
  mental: number | null;
  physical: number | null;
  sleep: number | null;
  mood: number | null;
  moods: string[];
  activities: HistoryActivity[];
  answers: HistoryAnswer[];
  ideationCount: number;
  ideationPeak: number | null;
  momentCount: number;
  momentPeak: number | null;
  capacity: number | null;
  capacityToday: number | null;
  capacityYesterday: number | null;
  wake: string | null;
  sleepTime: string | null;
  notes: string | null;
  emotions: string[];
};

export type HistoryEvent = {
  id: string;
  type: HistoryEventType;
  label: string;
  date: string;
  time: string;
  when: string;
  context: string | null;
  intensity: number | null;
};

export function ideationSummary(count: number, peak: number | null): string {
  const noun = count > 1 ? `${count} idées suicidaires` : "idée suicidaire";
  return peak == null ? noun : `${noun}, puissance ${peak}`;
}

export function momentSummary(count: number, peak: number | null): string {
  const noun = count > 1 ? `${count} moments importants` : "moment important";
  return peak == null ? noun : `${noun}, puissance ${peak}`;
}

export function eventPower(type: string, intensity: number | null): string {
  if (intensity == null) return "";
  if (type !== "SUICIDAL_IDEATION" && type !== "IMPORTANT_MOMENT") return "";
  return ` · puissance ${intensity}`;
}

export type HistorySnapshot = {
  days: WindowDays;
  from: string;
  to: string;
  points: HistoryPoint[];
  events: HistoryEvent[];
};
