"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateTimeLocalValue } from "@/lib/civil-time";
import { saveShortcutIdeation } from "@/lib/shortcut-actions";

const fieldClass =
  "min-h-24 w-full rounded-lg border border-input bg-card px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ShortcutIdeation({
  shortcutKey,
  timeZone,
}: {
  shortcutKey: string;
  timeZone: string;
}) {
  const [state, action, pending] = useActionState(saveShortcutIdeation.bind(null, shortcutKey), null);
  const [when, setWhen] = useState(() => dateTimeLocalValue(timeZone));
  const [power, setPower] = useState<number | null>(null);

  if (state?.ok) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">C&apos;est noté.</h1>
        <p className="text-base leading-7 text-muted-foreground">Vous pouvez fermer cette page.</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Idée suicidaire</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          L&apos;heure est déjà remplie. La puissance va de 1 à 10, 10 étant la plus forte.
        </p>
      </header>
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
        <textarea name="context" maxLength={2000} rows={3} className={fieldClass} />
      </label>
      {state?.error ? <p className="text-sm">{state.error}</p> : null}
      <Button type="submit" size="touch" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
