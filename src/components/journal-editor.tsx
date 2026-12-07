"use client";

import { useRef, useState, useTransition } from "react";
import { saveJournalNote } from "@/lib/journal-actions";

const PROMPTS = [
  "Qu'est-ce qui a pesé ?",
  "Qu'est-ce qui a aidé ?",
  "Une pensée à garder",
  "Ce que je veux dire au psy",
] as const;

const fieldClass =
  "min-h-64 w-full rounded-lg border border-input bg-card px-3.5 py-3 text-base leading-7 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function JournalEditor({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const saved = useRef(initial);
  if (initial !== seen) {
    setSeen(initial);
    saved.current = initial.trim();
    if (text.trim() !== initial.trim()) setText(initial);
  }

  function persist(value: string) {
    const next = value.trim();
    if (next === saved.current) return;
    startTransition(async () => {
      const result = await saveJournalNote(value);
      if (result.error) {
        setStatus(result.error);
        return;
      }
      saved.current = next;
      setStatus("Enregistré");
    });
  }

  function insert(prompt: string) {
    if (text.includes(prompt)) return;
    const next = text.trim() ? `${text.replace(/\s+$/, "")}\n\n${prompt}\n` : `${prompt}\n`;
    setText(next);
    persist(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="min-h-11 rounded-full border border-input px-3 text-left text-sm leading-5 text-muted-foreground"
            onClick={() => insert(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        maxLength={4000}
        placeholder="Une pensée, une piste, ce qui traverse."
        aria-label="Texte du jour"
        className={fieldClass}
        onChange={(event) => {
          setText(event.target.value);
          setStatus(null);
        }}
        onBlur={(event) => persist(event.target.value)}
      />
      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}
    </div>
  );
}
