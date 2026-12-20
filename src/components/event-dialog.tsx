"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuickDialog } from "@/components/quick-dialog";
import { clockValue, dateTimeLocalValue } from "@/lib/civil-time";
import { saveEvent, updateEvent } from "@/lib/journal-actions";

const fieldClass =
  "min-h-24 w-full rounded-lg border border-input bg-card px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const POWER_HINT = "L'heure est déjà remplie. La puissance va de 1 à 10, 10 étant la plus forte.";

export function EventDialog({
  type,
  label,
  title,
  timeZone,
  day,
}: {
  type: "SUICIDAL_IDEATION" | "IMPORTANT_MOMENT";
  label: string;
  title: string;
  timeZone: string;
  day: string;
}) {
  return (
    <QuickDialog label={label} title={title} hint={POWER_HINT}>
      {({ formKey, close }) => (
        <EventForm key={formKey} type={type} timeZone={timeZone} day={day} close={close} />
      )}
    </QuickDialog>
  );
}

export function EventEdit({
  id,
  type,
  title,
  timeZone,
  when,
  context,
  intensity,
}: {
  id: string;
  type: "SUICIDAL_IDEATION" | "IMPORTANT_MOMENT";
  title: string;
  timeZone: string;
  when: string;
  context: string | null;
  intensity: number | null;
}) {
  return (
    <QuickDialog
      label="Modifier"
      title={title}
      hint="Vous pouvez préciser l'heure, la puissance et le contexte."
      appearance="text"
    >
      {({ formKey, close }) => (
        <EventForm
          key={formKey}
          type={type}
          timeZone={timeZone}
          close={close}
          event={{ id, when, context, intensity }}
        />
      )}
    </QuickDialog>
  );
}

function EventForm({
  type,
  timeZone,
  day,
  close,
  event,
}: {
  type: "SUICIDAL_IDEATION" | "IMPORTANT_MOMENT";
  timeZone: string;
  day?: string;
  close: () => void;
  event?: {
    id: string;
    when: string;
    context: string | null;
    intensity: number | null;
  };
}) {
  const [state, action, pending] = useActionState(
    event ? updateEvent.bind(null, event.id) : saveEvent.bind(null, type),
    null,
  );
  const [when, setWhen] = useState(
    () => event?.when ?? defaultEventWhen(timeZone, day),
  );
  const [power, setPower] = useState<number | null>(event?.intensity ?? null);
  const [context, setContext] = useState(() => event?.context ?? "");

  useEffect(() => {
    if (state?.ok) close();
  }, [state, close]);

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm">
        Heure
        <Input
          type="datetime-local"
          name="occurredAt"
          required
          value={when}
          onChange={(event) => setWhen(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-2 text-sm">
        <span className="flex items-baseline justify-between gap-3">
          <span>Puissance</span>
          <span className="text-base font-semibold tabular-nums">{power ?? "—"}</span>
        </span>
        <input
          className="score power"
          type="range"
          min={1}
          max={10}
          step={1}
          value={power ?? 5}
          aria-valuetext={power == null ? "non choisie" : String(power)}
          onChange={(event) => setPower(Number(event.target.value))}
        />
        <input type="hidden" name="intensity" value={power ?? ""} />
      </label>
      <label className="flex flex-col gap-2 text-sm">
        Contexte, si vous voulez
        <textarea
          name="context"
          maxLength={2000}
          rows={3}
          value={context}
          onChange={(event) => setContext(event.target.value)}
          className={fieldClass}
        />
      </label>
      {state?.error ? <p className="text-sm">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="touch" className="flex-1" onClick={close}>
          Fermer
        </Button>
        <Button type="submit" size="touch" className="flex-1" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

function defaultEventWhen(timeZone: string, day?: string): string {
  const now = dateTimeLocalValue(timeZone);
  if (!day || now.startsWith(`${day}T`)) return now;
  return `${day}T${clockValue(new Date(), timeZone)}`;
}
