"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveTimezone } from "@/lib/journal-actions";

export function TimezoneForm({ timezone }: { timezone: string }) {
  const [state, action, pending] = useActionState(saveTimezone, null);

  return (
    <form action={action} className="space-y-3">
      <label className="flex flex-col gap-2 text-sm">
        Fuseau du journal
        <Input name="timezone" defaultValue={timezone} autoComplete="off" required />
      </label>
      <p className="text-sm leading-6 text-muted-foreground">
        Le réveil, le coucher et les événements sont rangés sur le jour civil de cet horaire.
        Exemple : Europe/Paris.
      </p>
      {state?.ok ? <p className="text-sm">Fuseau enregistré.</p> : null}
      {state?.error ? <p className="text-sm">{state.error}</p> : null}
      <Button type="submit" variant="outline" size="touch" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer le fuseau"}
      </Button>
    </form>
  );
}
