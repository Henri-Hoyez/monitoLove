"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_LABELS,
  isActivityCategory,
  type ActivityCategory,
  type TodayActivity,
} from "@/lib/activity-types";
import {
  addActivity,
  removeActivity,
  saveActivityCategory,
  saveActivityMinutes,
} from "@/lib/journal-actions";

const itemTitleClass = "text-base font-semibold tracking-tight text-foreground";

const selectClassName =
  "h-11 w-fit max-w-full rounded-lg border border-foreground/10 bg-muted/40 px-2.5 text-sm text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ActivitiesPanel({
  activities,
  date,
}: {
  activities: TodayActivity[];
  date: string;
}) {
  const [state, action, pending] = useActionState(addActivity.bind(null, date), null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="space-y-4">
      {activities.length === 0 ? (
        <p className="text-sm leading-6 text-muted-foreground">
          Aucune activité pour le moment. Celles que vous ajoutez restent ici.
        </p>
      ) : (
        <ul className="space-y-3">
          {ACTIVITY_CATEGORIES.flatMap((category) =>
            activities
              .filter((activity) => activity.category === category)
              .map((activity) => <ActivityRow key={activity.id} activity={activity} date={date} />),
          )}
        </ul>
      )}
      <form ref={formRef} action={action} className="space-y-3">
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <Input
              name="name"
              className="min-w-0 flex-1"
              placeholder="Ex: Marche, amis..."
              maxLength={60}
              aria-label="Nouvelle activité"
            />
            <Input
              name="minutes"
              className="w-20 shrink-0"
              inputMode="numeric"
              placeholder="min"
              aria-label="Minutes"
            />
            <Button type="submit" size="touch" className="shrink-0" disabled={pending}>
              {pending ? "Ajout…" : "Ajouter"}
            </Button>
          </div>
          {state?.error ? <p className="text-sm">{state.error}</p> : null}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm text-muted-foreground">Famille</legend>
          <div className="grid grid-cols-3 gap-2">
            {ACTIVITY_CATEGORIES.map((category) => (
              <label
                key={category}
                className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-input px-2 text-center text-sm leading-tight text-muted-foreground has-[:checked]:border-transparent has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
              >
                <input
                  type="radio"
                  name="category"
                  value={category}
                  required
                  className="sr-only"
                />
                {ACTIVITY_CATEGORY_LABELS[category]}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </div>
  );
}

function ActivityRow({ activity, date }: { activity: TodayActivity; date: string }) {
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<ActivityCategory>(activity.category);
  const [seenCategory, setSeenCategory] = useState(activity.category);
  const saved = activity.minutes == null ? "" : String(activity.minutes);

  if (activity.category !== seenCategory) {
    setSeenCategory(activity.category);
    setCategory(activity.category);
  }

  return (
    <li className="space-y-2">
      <div className="flex items-center gap-2">
        <span className={`min-w-0 flex-1 truncate ${itemTitleClass}`} title={activity.name}>
          {activity.name}
        </span>
        <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
          <Input
            key={saved}
            className="w-20"
            inputMode="numeric"
            defaultValue={saved}
            aria-label={`Minutes pour ${activity.name}`}
            placeholder="min"
            onBlur={(event) => {
              const next = event.target.value;
              if (next.trim() === saved) return;
              void saveActivityMinutes(activity.id, next, date).then((result) => {
                setError(result.error ?? null);
              });
            }}
          />
          min
        </label>
        <form action={removeActivity} className="shrink-0">
          <input type="hidden" name="id" value={activity.id} />
          <Button type="submit" variant="ghost" size="touch" className="w-12 px-0" aria-label="Retirer">
            <X className="size-5" />
          </Button>
        </form>
      </div>
      <label className="block text-sm text-muted-foreground">
        <span className="sr-only">Famille de {activity.name}</span>
        <select
          className={selectClassName}
          value={category}
          aria-label={`Famille de ${activity.name}`}
          onChange={(event) => {
            const next = event.target.value;
            if (!isActivityCategory(next) || next === category) return;
            const previous = category;
            setCategory(next);
            void saveActivityCategory(activity.id, next).then((result) => {
              if (result.error) {
                setCategory(previous);
                setError(result.error);
                return;
              }
              setError(null);
            });
          }}
        >
          {ACTIVITY_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {ACTIVITY_CATEGORY_LABELS[item]}
            </option>
          ))}
        </select>
      </label>
      {error ? <p className="text-sm">{error}</p> : null}
    </li>
  );
}
