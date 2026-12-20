"use client";

import { useRef, useState, useTransition } from "react";
import { saveCheckinChoice, saveCheckinScore, saveCheckinTally } from "@/lib/checkin-actions";
import { stepCheckinCount, type CheckinItem } from "@/lib/checkin";
import { Button } from "@/components/ui/button";

const itemTitleClass = "text-base font-semibold tracking-tight text-foreground";

export function CheckinPanel({ items, date }: { items: CheckinItem[]; date: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function commitScale(id: string, value: number) {
    startTransition(async () => {
      const result = await saveCheckinScore(id, value, date);
      setNotice(result.error ?? "Enregistré");
    });
  }

  function commitChoice(id: string, value: boolean) {
    startTransition(async () => {
      const result = await saveCheckinChoice(id, value, date);
      setNotice(result.error ?? "Enregistré");
    });
  }

  function commitCount(id: string, value: number): Promise<void> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const result = await saveCheckinTally(id, value, date);
        setNotice(result.error ?? "Enregistré");
        resolve();
      });
    });
  }

  if (items.length === 0) {
    return (
      <p className="text-sm leading-6 text-muted-foreground">
        Aucune question pour le moment. Elles se règlent dans Paramètres.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {items.map((item) => {
        if (item.kind === "BOOLEAN") {
          return (
            <YesNo
              key={item.id}
              label={item.label}
              initial={item.bool}
              onCommit={(value) => commitChoice(item.id, value)}
            />
          );
        }
        if (item.kind === "COUNTER") {
          return (
            <CountStepper
              key={item.id}
              label={item.label}
              initial={item.scale}
              onCommit={(value) => commitCount(item.id, value)}
            />
          );
        }
        return (
          <ScoreSlider
            key={item.id}
            label={item.label}
            initial={item.scale}
            onCommit={(value) => commitScale(item.id, value)}
          />
        );
      })}
      {notice ? (
        <p className="text-sm text-muted-foreground">{pending ? "Enregistrement…" : notice}</p>
      ) : null}
    </div>
  );
}

function ScoreSlider({
  label,
  initial,
  onCommit,
}: {
  label: string;
  initial: number | null;
  onCommit: (value: number) => void;
}) {
  const [value, setValue] = useState<number | null>(initial);
  const latest = useRef(initial);
  const lastCommitted = useRef(initial);

  function commit() {
    const next = latest.current;
    if (next == null || next === lastCommitted.current) return;
    lastCommitted.current = next;
    onCommit(next);
  }

  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between gap-3">
        <span className={itemTitleClass}>{label}</span>
        <span className="text-base font-semibold tabular-nums">{value ?? "—"}</span>
      </span>
      <input
        className="score"
        type="range"
        min={1}
        max={10}
        step={1}
        value={value ?? 5}
        aria-valuetext={value == null ? "non choisi" : String(value)}
        onChange={(event) => {
          const next = Number(event.target.value);
          latest.current = next;
          setValue(next);
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </label>
  );
}

function CountStepper({
  label,
  initial,
  onCommit,
}: {
  label: string;
  initial: number | null;
  onCommit: (value: number) => Promise<void>;
}) {
  const [value, setValue] = useState<number | null>(initial);
  const desired = useRef(initial);
  const saved = useRef(initial);
  const lock = useRef(false);

  async function flush() {
    if (lock.current) return;
    lock.current = true;
    try {
      while (desired.current !== saved.current) {
        const target = desired.current;
        if (target == null) break;
        await onCommit(target);
        if (desired.current === target) saved.current = target;
      }
    } finally {
      lock.current = false;
      if (desired.current !== saved.current) void flush();
    }
  }

  function step(delta: -1 | 1) {
    const next = stepCheckinCount(desired.current, delta);
    if (next == null) return;
    desired.current = next;
    setValue(next);
    void flush();
  }

  return (
    <div className="space-y-2">
      <p className={itemTitleClass}>{label}</p>
      <div className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-2">
        <Button
          type="button"
          size="touch"
          variant="outline"
          aria-label={`Diminuer ${label}`}
          disabled={stepCheckinCount(value, -1) == null}
          onClick={() => step(-1)}
        >
          −
        </Button>
        <span className="text-center text-2xl font-semibold tabular-nums" aria-live="polite">
          {value ?? 0}
        </span>
        <Button
          type="button"
          size="touch"
          variant="outline"
          aria-label={`Augmenter ${label}`}
          disabled={stepCheckinCount(value, 1) == null}
          onClick={() => step(1)}
        >
          +
        </Button>
      </div>
    </div>
  );
}

function YesNo({
  label,
  initial,
  onCommit,
}: {
  label: string;
  initial: boolean | null;
  onCommit: (value: boolean) => void;
}) {
  const [value, setValue] = useState<boolean | null>(initial);

  function choose(next: boolean) {
    if (value === next) return;
    setValue(next);
    onCommit(next);
  }

  return (
    <div className="space-y-2">
      <p className={itemTitleClass}>{label}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          size="touch"
          variant={value === true ? "default" : "outline"}
          aria-pressed={value === true}
          onClick={() => choose(true)}
        >
          Oui
        </Button>
        <Button
          type="button"
          size="touch"
          variant={value === false ? "default" : "outline"}
          aria-pressed={value === false}
          onClick={() => choose(false)}
        >
          Non
        </Button>
      </div>
    </div>
  );
}
