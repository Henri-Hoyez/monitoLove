"use client";

import { X } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { forgetEmotion, noteEmotion, removeEmotion } from "@/lib/emotion-actions";
import { clockValue } from "@/lib/civil-time";
import {
  cleanEmotionName,
  sortEmotionNotes,
  type EmotionChip,
  type EmotionNote,
} from "@/lib/emotions";

type EmotionActions = {
  note: (name: string, time: string) => Promise<{ error?: string; id?: string }>;
  remove: (id: string) => Promise<{ error?: string }>;
  forget: (name: string) => Promise<{ error?: string }>;
};

const sessionActions: EmotionActions = {
  note: noteEmotion,
  remove: removeEmotion,
  forget: forgetEmotion,
};

const fieldClass =
  "h-12 min-w-0 flex-1 rounded-lg border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function signature(tags: EmotionChip[], notes: EmotionNote[]): string {
  return `${tags.map((tag) => `${tag.nameKey}:${tag.name}`).join("|")}#${notes
    .map((note) => `${note.id}:${note.time}:${note.name}`)
    .join("|")}`;
}

export function EmotionPicker({
  tags,
  notes,
  timeZone,
  actions = sessionActions,
}: {
  tags: EmotionChip[];
  notes: EmotionNote[];
  timeZone: string;
  actions?: EmotionActions;
}) {
  const [items, setItems] = useState(tags);
  const [lines, setLines] = useState(notes);
  const [seen, setSeen] = useState(signature(tags, notes));
  const [time, setTime] = useState(() => clockValue(new Date(), timeZone));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const incoming = signature(tags, notes);
  if (incoming !== seen) {
    setSeen(incoming);
    setItems(tags);
    setLines(notes);
  }

  function remember(name: string, nameKey: string, at: string) {
    if (lines.some((line) => line.nameKey === nameKey && line.time === at)) return;
    const localId = `local-${nameKey}-${at}-${Date.now()}`;
    setLines((current) =>
      sortEmotionNotes([...current, { id: localId, name, nameKey, time: at }]),
    );
    setItems((current) => {
      if (current.some((item) => item.nameKey === nameKey)) return current;
      return [...current, { name, nameKey, custom: true, selected: true }];
    });
    startTransition(async () => {
      const result = await actions.note(name, at);
      if (result.error || !result.id) {
        setLines((current) => current.filter((line) => line.id !== localId));
        setError(result.error ?? "Le mot n'a pas pu être noté.");
        return;
      }
      setLines((current) =>
        current.map((line) => (line.id === localId ? { ...line, id: result.id ?? line.id } : line)),
      );
    });
  }

  function drop(note: EmotionNote) {
    const previous = lines;
    setError(null);
    setLines((current) => current.filter((line) => line.id !== note.id));
    if (note.id.startsWith("local-")) return;
    startTransition(async () => {
      const result = await actions.remove(note.id);
      if (result.error) {
        setLines(previous);
        setError(result.error);
      }
    });
  }

  function forget(tag: EmotionChip) {
    const previousItems = items;
    const previousLines = lines;
    setError(null);
    setItems((current) => current.filter((item) => item.nameKey !== tag.nameKey));
    setLines((current) => current.filter((line) => line.nameKey !== tag.nameKey));
    startTransition(async () => {
      const result = await actions.forget(tag.name);
      if (result.error) {
        setItems(previousItems);
        setLines(previousLines);
        setError(result.error);
      }
    });
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = cleanEmotionName(draft);
    if ("error" in cleaned) {
      setError(cleaned.error);
      return;
    }
    setError(null);
    setDraft("");
    remember(cleaned.name, cleaned.nameKey, time);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Un appui note le mot à l&apos;heure choisie. La même émotion peut revenir plus tard.
      </p>
      <label className="flex items-center justify-between gap-3">
        <span className="text-base font-semibold tracking-tight">Heure</span>
        <input
          type="time"
          value={time}
          aria-label="Heure de l'émotion"
          className="h-12 rounded-lg border border-input bg-card px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          onChange={(event) => setTime(event.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Émotions">
        {items.map((tag) => (
          <span
            key={tag.nameKey}
            className="inline-flex items-center rounded-full border border-input text-muted-foreground"
          >
            <button
              type="button"
              className="min-h-11 px-3 text-left text-sm leading-5"
              onClick={() => {
                setError(null);
                remember(tag.name, tag.nameKey, time);
              }}
            >
              {tag.name}
            </button>
            {tag.custom ? (
              <button
                type="button"
                aria-label={`Oublier ${tag.name}`}
                className="inline-flex min-h-11 items-center pr-2.5 pl-0.5"
                onClick={() => forget(tag)}
              >
                <X className="size-4" />
              </button>
            ) : null}
          </span>
        ))}
      </div>
      {lines.length > 0 ? (
        <ul className="space-y-1">
          {lines.map((note) => (
            <li key={note.id} className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-base">
                <span className="tabular-nums text-muted-foreground">{note.time}</span>
                <span className="font-semibold tracking-tight"> · {note.name}</span>
              </p>
              <button
                type="button"
                aria-label={`Retirer ${note.name} à ${note.time}`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
                onClick={() => drop(note)}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className="flex gap-2" onSubmit={add}>
        <input
          value={draft}
          maxLength={40}
          placeholder="Un autre mot"
          aria-label="Ajouter une émotion"
          className={fieldClass}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" size="touch" className="shrink-0" disabled={pending}>
          Ajouter
        </Button>
      </form>
      {error ? <p className="text-sm text-muted-foreground">{error}</p> : null}
    </div>
  );
}
