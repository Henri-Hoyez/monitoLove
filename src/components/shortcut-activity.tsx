"use client";

import { useEffect, useState } from "react";
import { addShortcutActivity } from "@/lib/shortcut-actions";

type ActivityResult = Awaited<ReturnType<typeof addShortcutActivity>>;

const pending = new Map<string, Promise<ActivityResult>>();

export function ShortcutActivity({
  shortcutKey,
  name,
  minutes,
}: {
  shortcutKey: string;
  name: string;
  minutes: number;
}) {
  const [result, setResult] = useState<ActivityResult | null>(null);

  useEffect(() => {
    const id = `${shortcutKey}:${name}:${minutes}`;
    const job = pending.get(id) ?? addShortcutActivity(shortcutKey, name, minutes);
    pending.set(id, job);
    let alive = true;
    job.then((value) => {
      if (alive) setResult(value);
    });
    return () => {
      alive = false;
    };
  }, [shortcutKey, name, minutes]);

  if (!result) {
    return <p className="text-center text-base text-muted-foreground">Un instant…</p>;
  }
  if ("error" in result) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Raccourci arrêté</h1>
        <p className="text-base leading-7 text-muted-foreground">{result.error}</p>
      </div>
    );
  }
  if (result.applied === 0) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{result.name}</h1>
        <p className="text-base leading-7 text-muted-foreground">
          C&apos;est déjà au maximum pour aujourd&apos;hui.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">C&apos;est noté.</h1>
      <p className="text-base leading-7 text-muted-foreground">
        {result.name}, {result.applied} min de plus. Aujourd&apos;hui : {result.total} min.
      </p>
    </div>
  );
}
