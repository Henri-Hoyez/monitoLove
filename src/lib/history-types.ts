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

export type HistorySnapshot = {
  days: WindowDays;
  from: string;
  to: string;
  points: HistoryPoint[];
  events: HistoryEvent[];
};
