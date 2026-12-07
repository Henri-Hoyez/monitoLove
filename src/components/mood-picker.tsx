"use client";

import { useRef, useState, useTransition } from "react";
import { saveMood } from "@/lib/journal-actions";
import { MOODS, moodByValue, type MoodValue } from "@/lib/mood";

const itemTitleClass = "text-base font-semibold tracking-tight text-foreground";

export function MoodPicker({ initial }: { initial: number | null }) {
  const starting = moodByValue(initial)?.value ?? null;
  const [value, setValue] = useState<MoodValue | null>(starting);
  const [seen, setSeen] = useState(starting);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ticket = useRef(0);
  if (starting !== seen) {
    setSeen(starting);
    setValue(starting);
  }
  const current = moodByValue(value);

  function choose(next: MoodValue) {
    if (next === value) return;
    const previous = value;
    const mine = ticket.current + 1;
    ticket.current = mine;
    setValue(next);
    setError(null);
    startTransition(async () => {
      const result = await saveMood(next);
      if (ticket.current !== mine) return;
      if (result.error) {
        setValue(previous);
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Humeur du jour">
        {MOODS.map((mood) => {
          const selected = value === mood.value;
          return (
            <label
              key={mood.value}
              className="flex h-14 cursor-pointer items-center justify-center rounded-2xl text-3xl leading-none has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
              style={
                selected
                  ? { background: `${mood.color}22`, boxShadow: `inset 0 0 0 2px ${mood.color}` }
                  : undefined
              }
            >
              <input
                type="radio"
                name="mood"
                value={mood.value}
                checked={selected}
                className="sr-only"
                onChange={() => choose(mood.value)}
              />
              <span aria-hidden="true" className="pointer-events-none">
                {mood.glyph}
              </span>
              <span className="sr-only">{mood.label}</span>
            </label>
          );
        })}
      </div>
      <p className={current ? itemTitleClass : "text-sm text-muted-foreground"} style={current ? { color: current.color } : undefined}>
        {current ? current.label : "Une humeur pour la journée."}
      </p>
      {error ? <p className="text-sm">{error}</p> : null}
    </div>
  );
}
