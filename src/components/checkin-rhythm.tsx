"use client";

import { useRef, useState, useTransition } from "react";
import { saveCheckinRhythm } from "@/lib/checkin-actions";

export function CheckinRhythm({
  bed,
  wake,
  date,
}: {
  bed: string | null;
  wake: string | null;
  date: string;
}) {
  const [bedValue, setBedValue] = useState(bed ?? "");
  const [wakeValue, setWakeValue] = useState(wake ?? "");
  const [note, setNote] = useState("");
  const [, startTransition] = useTransition();
  const saved = useRef({ bed: bed ?? "", wake: wake ?? "" });

  function commit(field: "bed" | "wake", value: string) {
    if (value === saved.current[field]) return;
    startTransition(async () => {
      const result = await saveCheckinRhythm(field, value || null, date);
      if (result.error) {
        setNote(result.error);
        return;
      }
      saved.current[field] = value;
      setNote("");
    });
  }

  return (
    <div className="mb-5 space-y-2 border-b border-foreground/10 pb-4">
      <div className="grid grid-cols-2 gap-3">
        <TimeField
          label="Coucher"
          value={bedValue}
          onChange={(value) => {
            setBedValue(value);
            commit("bed", value);
          }}
        />
        <TimeField
          label="Lever"
          value={wakeValue}
          onChange={(value) => {
            setWakeValue(value);
            commit("wake", value);
          }}
        />
      </div>
      {note ? <p className="text-sm">{note}</p> : null}
    </div>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex min-w-0 flex-col gap-1.5">
      <span className="text-base font-semibold tracking-tight text-foreground">{label}</span>
      <span className="pointer-events-none flex h-12 items-center rounded-lg border border-input bg-muted/70 px-3.5 text-base tabular-nums text-foreground">
        {value || "––:––"}
      </span>
      <input
        type="time"
        value={value}
        step={60}
        aria-label={`Heure de ${label.toLowerCase()}`}
        className="absolute inset-x-0 bottom-0 h-12 w-full cursor-pointer opacity-0"
        onChange={(event) => onChange(event.target.value)}
        onBlur={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
