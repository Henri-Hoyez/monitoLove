"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CALENDAR_MAX_LIMIT, CALENDAR_MAX_MIN } from "@/lib/activity-calendar";
import { ENERGY_POINTS_MAX, ENERGY_POINTS_MIN, formatEnergyEffect, type EnergySetting } from "@/lib/energy";
import { saveActivityCalendar, saveEnergyPoints } from "@/lib/energy-actions";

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
            {group === "Activités" ? (
              <p className="text-sm leading-6 text-muted-foreground">
                Une activité cochée entre dans le calendrier. Pour une activité qui coûte, le maximum
                se choisit avec le psy. Une activité qui aide reste en dehors.
              </p>
            ) : null}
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
      {row.calendar ? <CalendarChoice row={row} /> : null}
      {error ? <p className="mt-2 text-sm">{error}</p> : null}
    </li>
  );
}

function CalendarChoice({ row }: { row: EnergySetting }) {
  const calendar = row.calendar;
  const [framed, setFramed] = useState(calendar?.framed ?? false);
  const [maxText, setMaxText] = useState(calendar?.maxMinutes == null ? "" : String(calendar.maxMinutes));
  const [seenFramed, setSeenFramed] = useState(calendar?.framed ?? false);
  const [seenMax, setSeenMax] = useState(calendar?.maxMinutes ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const skipBlur = useRef(false);
  if (!calendar) return null;
  if (calendar.framed !== seenFramed || calendar.maxMinutes !== seenMax) {
    setSeenFramed(calendar.framed);
    setSeenMax(calendar.maxMinutes);
    setFramed(calendar.framed);
    setMaxText(calendar.maxMinutes == null ? "" : String(calendar.maxMinutes));
  }
  if (calendar.category === "SUPPORT") {
    return <p className="mt-3 text-sm text-muted-foreground">Hors du calendrier.</p>;
  }

  function commit(nextFramed: boolean, nextMax: number | null) {
    const previousFramed = framed;
    const previousMax = maxText;
    setFramed(nextFramed);
    setMaxText(nextMax == null ? "" : String(nextMax));
    setError(null);
    startTransition(async () => {
      const result = await saveActivityCalendar(row.sourceKey, nextFramed, nextMax);
      if (result.error) {
        setFramed(previousFramed);
        setMaxText(previousMax);
        setError(result.error);
      }
    });
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            checked={framed}
            disabled={pending}
            onPointerDown={() => {
              if (framed) skipBlur.current = true;
            }}
            onChange={(event) => commit(event.target.checked, null)}
          />
          Dans le calendrier
        </label>
        {calendar.category === "COST" && framed ? (
          <label className="flex items-center gap-2 text-sm">
            <Input
              type="number"
              inputMode="numeric"
              min={CALENDAR_MAX_MIN}
              max={CALENDAR_MAX_LIMIT}
              step={15}
              value={maxText}
              disabled={pending}
              aria-label={`Maximum de ${row.label} dans le calendrier`}
              className="w-24"
              onChange={(event) => setMaxText(event.target.value)}
              onBlur={(event) => {
                if (skipBlur.current) {
                  skipBlur.current = false;
                  return;
                }
                const trimmed = event.currentTarget.value.trim();
                const next = trimmed === "" ? null : Number(trimmed);
                if (next === calendar.maxMinutes) return;
                if (next != null && !Number.isInteger(next)) {
                  setError("Le maximum va de 30 minutes à 12 heures.");
                  return;
                }
                commit(true, next);
              }}
            />
            min au plus
          </label>
        ) : null}
      </div>
      {calendar.category === "COST" && framed && calendar.maxMinutes == null && !error ? (
        <p className="text-sm text-muted-foreground">Indiquez le maximum, avec le psy.</p>
      ) : null}
      {error ? <p className="text-sm">{error}</p> : null}
    </div>
  );
}
