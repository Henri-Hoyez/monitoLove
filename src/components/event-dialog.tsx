"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuickDialog } from "@/components/quick-dialog";
import { dateTimeLocalValue } from "@/lib/civil-time";
import { saveEvent } from "@/lib/journal-actions";

const fieldClass =
  "min-h-24 w-full rounded-lg border border-input bg-transparent px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function EventDialog({
  type,
  label,
  title,
  timeZone,
}: {
  type: "SUICIDAL_IDEATION" | "IMPORTANT_MOMENT";
  label: string;
  title: string;
  timeZone: string;
}) {
  return (
    <QuickDialog
      label={label}
      title={title}
      hint="L'heure est déjà remplie. Le contexte est facultatif."
    >
      {({ formKey, close }) => (
        <EventForm key={formKey} type={type} timeZone={timeZone} close={close} />
      )}
    </QuickDialog>
  );
}

function EventForm({
  type,
  timeZone,
  close,
}: {
  type: "SUICIDAL_IDEATION" | "IMPORTANT_MOMENT";
  timeZone: string;
  close: () => void;
}) {
  const [state, action, pending] = useActionState(saveEvent.bind(null, type), null);
  const [when, setWhen] = useState(() => dateTimeLocalValue(timeZone));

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
        Contexte, si vous voulez
        <textarea name="context" maxLength={2000} rows={3} className={fieldClass} />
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
