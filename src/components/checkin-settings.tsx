"use client";

import { useActionState, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createCheckinMetric,
  deleteCheckinQuestion,
  renameCheckinQuestion,
  shiftCheckinQuestion,
  toggleCheckinQuestion,
} from "@/lib/checkin-actions";
import { checkinKindLabel, type CheckinItem } from "@/lib/checkin";

export function CheckinSettings({ metrics }: { metrics: CheckinItem[] }) {
  const [created, create, creating] = useActionState(createCheckinMetric, null);
  const [note, setNote] = useState("");
  const stamp = metrics.map((metric) => `${metric.id}:${metric.label}:${metric.position}:${metric.enabled}`).join("|");

  return (
    <div className="space-y-6">
      <p className="text-sm leading-6 text-muted-foreground">
        Les questions se préparent ici, avec le psy. Le check-in du jour les pose dans cet ordre.
        Une note va de 1 à 10. Un oui ou non reste un choix. Un compteur part de 0, monte
        jusqu&apos;à 99, et se règle avec + et −.
      </p>
      <ul className="space-y-4">
        {metrics.map((metric, index) => (
          <QuestionRow
            key={`${metric.id}:${stamp}`}
            metric={metric}
            first={index === 0}
            last={index === metrics.length - 1}
            onNote={setNote}
          />
        ))}
      </ul>
      <form action={create} className="space-y-3">
        <label className="flex flex-col gap-2 text-sm">
          Nouvelle question
          <Input name="label" placeholder="Ex: Traitement" autoComplete="off" />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Forme
          <select
            name="kind"
            defaultValue="BOOLEAN"
            className="h-12 w-full rounded-lg border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="BOOLEAN">Oui ou non</option>
            <option value="SCALE">Note de 1 à 10</option>
            <option value="COUNTER">Compteur</option>
          </select>
        </label>
        {created?.ok ? <p className="text-sm">Question ajoutée.</p> : null}
        {created?.error ? <p className="text-sm">{created.error}</p> : null}
        {note ? <p className="text-sm">{note}</p> : null}
        <Button type="submit" size="touch" className="w-full" disabled={creating}>
          {creating ? "Ajout…" : "Ajouter"}
        </Button>
      </form>
    </div>
  );
}

function QuestionRow({
  metric,
  first,
  last,
  onNote,
}: {
  metric: CheckinItem;
  first: boolean;
  last: boolean;
  onNote: (note: string) => void;
}) {
  const [label, setLabel] = useState(metric.label);
  const [pending, startTransition] = useTransition();

  function rename() {
    const next = label.trim().replace(/\s+/g, " ");
    if (next === metric.label) return;
    startTransition(async () => {
      const result = await renameCheckinQuestion(metric.id, next);
      onNote(result.error ?? "");
    });
  }

  function run(action: () => Promise<{ error?: string }>) {
    startTransition(async () => {
      const result = await action();
      onNote(result.error ?? "");
    });
  }

  return (
    <li className={metric.enabled ? "space-y-2" : "space-y-2 opacity-60"}>
      <label className="flex flex-col gap-2 text-sm">
        {checkinKindLabel(metric.kind)}
        <Input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          onBlur={rename}
          disabled={pending}
        />
      </label>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="touch"
          className="w-12 px-0"
          aria-label="Monter"
          disabled={pending || first}
          onClick={() => run(() => shiftCheckinQuestion(metric.id, "up"))}
        >
          <ArrowUp className="size-5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="touch"
          className="w-12 px-0"
          aria-label="Descendre"
          disabled={pending || last}
          onClick={() => run(() => shiftCheckinQuestion(metric.id, "down"))}
        >
          <ArrowDown className="size-5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="touch"
          className="min-w-0 flex-1"
          disabled={pending}
          onClick={() => run(() => toggleCheckinQuestion(metric.id, !metric.enabled))}
        >
          {metric.enabled ? "Masquer" : "Afficher"}
        </Button>
        {metric.builtin ? null : (
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="min-w-0 flex-1"
            disabled={pending}
            onClick={() => run(() => deleteCheckinQuestion(metric.id))}
          >
            Retirer
          </Button>
        )}
      </div>
    </li>
  );
}
