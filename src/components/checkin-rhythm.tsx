"use client";

import { useRef, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { saveCheckinRhythm } from "@/lib/checkin-actions";

export function CheckinRhythm({ bed, wake }: { bed: string | null; wake: string | null }) {
  const [bedValue, setBedValue] = useState(bed ?? "");
  const [wakeValue, setWakeValue] = useState(wake ?? "");
  const [note, setNote] = useState("");
  const [, startTransition] = useTransition();
  const saved = useRef({ bed: bed ?? "", wake: wake ?? "" });

  function commit(field: "bed" | "wake", value: string) {
    if (value === saved.current[field]) return;
    startTransition(async () => {
      const result = await saveCheckinRhythm(field, value || null);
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
        <label className="flex min-w-0 flex-col gap-1.5 text-sm text-muted-foreground">
          Coucher
          <Input
            type="time"
            value={bedValue}
            step={60}
            onChange={(event) => {
              setBedValue(event.target.value);
              commit("bed", event.target.value);
            }}
            onBlur={(event) => commit("bed", event.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm text-muted-foreground">
          Lever
          <Input
            type="time"
            value={wakeValue}
            step={60}
            onChange={(event) => {
              setWakeValue(event.target.value);
              commit("wake", event.target.value);
            }}
            onBlur={(event) => commit("wake", event.target.value)}
          />
        </label>
      </div>
      {note ? <p className="text-sm">{note}</p> : null}
    </div>
  );
}
