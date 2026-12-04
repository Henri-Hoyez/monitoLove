export type ActionState = {
  ok?: boolean;
  error?: string;
  key?: string;
  message?: string;
};

export type CalendarActionState = {
  ok?: boolean;
  error?: string;
  calendars?: { name: string; url: string }[];
};
