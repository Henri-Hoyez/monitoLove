export const ACTIVITY_CATEGORIES = ["COST", "SUPPORT", "REGULATION"] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ACTIVITY_CATEGORY_LABELS: Record<ActivityCategory, string> = {
  COST: "Qui coûtent",
  SUPPORT: "Qui aident",
  REGULATION: "Régulation de l'humeur",
};

export function isActivityCategory(value: string): value is ActivityCategory {
  return (ACTIVITY_CATEGORIES as readonly string[]).includes(value);
}

export type TodayActivity = {
  id: string;
  name: string;
  category: ActivityCategory;
  minutes: number | null;
};
