"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ENERGY_POINTS_MAX, ENERGY_POINTS_MIN, formatEnergyEffect, type EnergySetting } from "@/lib/energy";
import { saveEnergyPoints } from "@/lib/energy-actions";

const GROUPS = ["Check-in", "Événements", "Activités"] as const;

export function EnergySettings({ rows }: { rows: EnergySetting[] }) {
  return (
    <div className="space-y-6">
      <p className="text-sm leading-6 text-muted-foreground">
        Ce niveau estime la capacité à encaisser la journée. 0 est plus que critique, 100 est un
        état correct. Le chiffre du jour est la moyenne entre le niveau de la veille et le calcul
        d&apos;aujourd&apos;hui. Les points se règlent avec le psy. Un nombre positif soutient, un
        nombre négatif pèse.
      </p>
      {GROUPS.map((group) => {
        const items = rows.filter((row) => row.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-3">
            <h3 className="text-sm font-medium">{group}</h3>
            <ul className="space-y-3">
              {items.map((row) => (
                <WeightRow key={`${row.source}:${row.sourceKey}`} row={row} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function WeightRow({ row }: { row: EnergySetting }) {
  const [points, setPoints] = useState(row.points);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function commit(next: number) {
    if (!Number.isInteger(next) || next < ENERGY_POINTS_MIN || next > ENERGY_POINTS_MAX) {
      setError(`Les points vont de ${ENERGY_POINTS_MIN} à ${ENERGY_POINTS_MAX}.`);
      return;
    }
    if (next === points) return;
    const previous = points;
    setPoints(next);
    setError(null);
    startTransition(async () => {
      const result = await saveEnergyPoints(row.source, row.sourceKey, next);
      if (result.error) {
        setPoints(previous);
        setError(result.error);
      }
    });
  }

  return (
    <li className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{row.label}</p>
          <p className="text-sm leading-5 text-muted-foreground">{row.hint}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="w-12 px-0"
            aria-label={`Diminuer ${row.label}`}
            disabled={pending || points <= ENERGY_POINTS_MIN}
            onClick={() => commit(points - 1)}
          >
            −
          </Button>
          <span className="w-12 text-center text-base font-semibold tabular-nums">
            {formatEnergyEffect(points)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="w-12 px-0"
            aria-label={`Augmenter ${row.label}`}
            disabled={pending || points >= ENERGY_POINTS_MAX}
            onClick={() => commit(points + 1)}
          >
            +
          </Button>
        </div>
      </div>
      {error ? <p className="mt-2 text-sm">{error}</p> : null}
    </li>
  );
}
