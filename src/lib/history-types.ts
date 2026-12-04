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
  activities: HistoryActivity[];
  answers: HistoryAnswer[];
  ideationCount: number;
  ideationPeak: number | null;
  wake: string | null;
  sleepTime: string | null;
  notes: string | null;
};

export type HistoryEvent = {
  id: string;
  type: HistoryEventType;
  label: string;
  date: string;
  time: string;
  context: string | null;
  intensity: number | null;
};

export function ideationSummary(count: number, peak: number | null): string {
  const noun = count > 1 ? `${count} idées suicidaires` : "idée suicidaire";
  return peak == null ? noun : `${noun}, puissance ${peak}`;
}

export type HistorySnapshot = {
  days: WindowDays;
  from: string;
  to: string;
  points: HistoryPoint[];
  events: HistoryEvent[];
};
