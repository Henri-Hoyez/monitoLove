"use client";

import { X } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  forgetEmotion,
  noteEmotion,
  removeEmotion,
  saveEmotionContext,
} from "@/lib/emotion-actions";
import { clockValue } from "@/lib/civil-time";
import {
  cleanEmotionName,
  sortEmotionNotes,
  type EmotionChip,
  type EmotionNote,
} from "@/lib/emotions";
import { FEELING_CONTEXT_MAX } from "@/lib/feeling-note";
import { noteMood, removeMood, saveMoodContext } from "@/lib/mood-actions";
import { MOODS, moodByValue, sortMoodNotes, type MoodNote, type MoodValue } from "@/lib/mood";

type FeelingActions = {
  noteEmotion: (
    name: string,
    time: string,
    context?: string | null,
    date?: string,
  ) => Promise<{ error?: string; id?: string }>;
  removeEmotion: (id: string) => Promise<{ error?: string }>;
  forgetEmotion: (name: string) => Promise<{ error?: string }>;
  saveEmotionContext: (id: string, context: string) => Promise<{ error?: string }>;
  noteMood: (
    mood: number,
    time: string,
    context?: string | null,
    date?: string,
  ) => Promise<{ error?: string; id?: string }>;
  removeMood: (id: string, date?: string) => Promise<{ error?: string }>;
  saveMoodContext: (id: string, context: string) => Promise<{ error?: string }>;
};

const sessionActions: FeelingActions = {
  noteEmotion,
  removeEmotion,
  forgetEmotion,
  saveEmotionContext,
  noteMood,
  removeMood,
  saveMoodContext,
};

const fieldClass =
  "h-12 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

type FeelingLine =
  | { kind: "mood"; id: string; time: string | null; mood: MoodValue; context: string | null }
  | { kind: "emotion"; id: string; time: string; name: string; nameKey: string; context: string | null };

function signature(tags: EmotionChip[], moods: MoodNote[], emotions: EmotionNote[]): string {
  return `${tags.map((tag) => `${tag.nameKey}:${tag.name}`).join("|")}#${moods
    .map((note) => `${note.id}:${note.time}:${note.mood}:${note.context ?? ""}`)
    .join("|")}#${emotions.map((note) => `${note.id}:${note.time}:${note.name}:${note.context ?? ""}`).join("|")}`;
}

function sortLines(lines: FeelingLine[]): FeelingLine[] {
  return [...lines].sort((a, b) => {
    const time = (a.time ?? "").localeCompare(b.time ?? "");
    if (time !== 0) return time;
    if (a.kind !== b.kind) return a.kind === "mood" ? -1 : 1;
    if (a.kind === "mood" && b.kind === "mood") return a.mood - b.mood;
    if (a.kind === "emotion" && b.kind === "emotion") return a.name.localeCompare(b.name, "fr");
    return 0;
  });
}

export function FeelingPicker({
  tags,
  moods,
  emotions,
  timeZone,
  date,
  actions = sessionActions,
}: {
  tags: EmotionChip[];
  moods: MoodNote[];
  emotions: EmotionNote[];
  timeZone: string;
  date?: string;
  actions?: FeelingActions;
}) {
  const [items, setItems] = useState(tags);
  const [moodLines, setMoodLines] = useState(moods);
  const [emotionLines, setEmotionLines] = useState(emotions);
  const [seen, setSeen] = useState(signature(tags, moods, emotions));
  const [time, setTime] = useState(() => clockValue(new Date(), timeZone));
  const [cause, setCause] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const incoming = signature(tags, moods, emotions);
  if (incoming !== seen) {
    setSeen(incoming);
    setItems(tags);
    setMoodLines(moods);
    setEmotionLines(emotions);
  }

  const lines = sortLines([
    ...moodLines.map((note) => ({ kind: "mood" as const, ...note })),
    ...emotionLines.map((note) => ({ kind: "emotion" as const, ...note })),
  ]);

  function rememberMood(next: MoodValue) {
    const context = cause.trim() || null;
    const existing = moodLines.find((line) => line.mood === next && line.time === time);
    if (existing && (existing.context ?? "") === (context ?? "")) return;
    const localId = existing?.id ?? `local-mood-${next}-${time}-${Date.now()}`;
    setError(null);
    setMoodLines((current) =>
      sortMoodNotes([
        ...current.filter((line) => line.id !== "legacy" && line.id !== existing?.id),
        { id: localId, mood: next, time, context },
      ]),
    );
    startTransition(async () => {
      const result = await actions.noteMood(next, time, context, date);
      if (result.error || !result.id) {
        setMoodLines((current) => current.filter((line) => line.id !== localId));
        setError(result.error ?? "L'humeur n'a pas pu être notée.");
        return;
      }
      setMoodLines((current) =>
        current.map((line) => (line.id === localId ? { ...line, id: result.id ?? line.id } : line)),
      );
    });
  }

  function rememberEmotion(name: string, nameKey: string, at: string) {
    const context = cause.trim() || null;
    const existing = emotionLines.find((line) => line.nameKey === nameKey && line.time === at);
    if (existing && (existing.context ?? "") === (context ?? "")) return;
    const localId = existing?.id ?? `local-${nameKey}-${at}-${Date.now()}`;
    setEmotionLines((current) =>
      sortEmotionNotes([
        ...current.filter((line) => line.id !== existing?.id),
        { id: localId, name, nameKey, time: at, context },
      ]),
    );
    setItems((current) => {
      if (current.some((item) => item.nameKey === nameKey)) return current;
      return [...current, { name, nameKey, custom: true, selected: true }];
    });
    startTransition(async () => {
      const result = await actions.noteEmotion(name, at, context, date);
      if (result.error || !result.id) {
        setEmotionLines((current) => current.filter((line) => line.id !== localId));
        setError(result.error ?? "Le mot n'a pas pu être noté.");
        return;
      }
      setEmotionLines((current) =>
        current.map((line) => (line.id === localId ? { ...line, id: result.id ?? line.id } : line)),
      );
    });
  }

  function drop(line: FeelingLine) {
    setError(null);
    if (line.kind === "mood") {
      const previous = moodLines;
      setMoodLines((current) => current.filter((note) => note.id !== line.id));
      if (line.id.startsWith("local-")) return;
      startTransition(async () => {
        const result = await actions.removeMood(line.id, date);
        if (result.error) {
          setMoodLines(previous);
          setError(result.error);
        }
      });
      return;
    }
    const previous = emotionLines;
    setEmotionLines((current) => current.filter((note) => note.id !== line.id));
    if (line.id.startsWith("local-")) return;
    startTransition(async () => {
      const result = await actions.removeEmotion(line.id);
      if (result.error) {
        setEmotionLines(previous);
        setError(result.error);
      }
    });
  }

  function saveLineContext(line: FeelingLine, raw: string) {
    if (line.id === "legacy" || line.id.startsWith("local-")) return;
    const context = raw.trim() || null;
    if ((line.context ?? "") === (context ?? "")) return;
    setError(null);
    if (line.kind === "mood") {
      const previous = moodLines;
      setMoodLines((current) =>
        current.map((note) => (note.id === line.id ? { ...note, context } : note)),
      );
      startTransition(async () => {
        const result = await actions.saveMoodContext(line.id, raw);
        if (result.error) {
          setMoodLines(previous);
          setError(result.error);
        }
      });
      return;
    }
    const previous = emotionLines;
    setEmotionLines((current) =>
      current.map((note) => (note.id === line.id ? { ...note, context } : note)),
    );
    startTransition(async () => {
      const result = await actions.saveEmotionContext(line.id, raw);
      if (result.error) {
        setEmotionLines(previous);
        setError(result.error);
      }
    });
  }

  function forget(tag: EmotionChip) {
    const previousItems = items;
    const previousLines = emotionLines;
    setError(null);
    setItems((current) => current.filter((item) => item.nameKey !== tag.nameKey));
    setEmotionLines((current) => current.filter((line) => line.nameKey !== tag.nameKey));
    startTransition(async () => {
      const result = await actions.forgetEmotion(tag.name);
      if (result.error) {
        setItems(previousItems);
        setEmotionLines(previousLines);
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
    rememberEmotion(cleaned.name, cleaned.nameKey, time);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Un appui note l&apos;humeur ou le mot à l&apos;heure choisie. L&apos;humeur peut changer dans
        la journée. Un texte court peut dire ce qui l&apos;a généré.
      </p>
      <label className="flex items-center justify-between gap-3">
        <span className="text-base font-semibold tracking-tight">Heure</span>
        <input
          type="time"
          value={time}
          aria-label="Heure de l'humeur ou de l'émotion"
          className="h-12 rounded-lg border border-input bg-card px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          onChange={(event) => setTime(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-base font-semibold tracking-tight">Ce qui l&apos;a généré</span>
        <input
          value={cause}
          maxLength={FEELING_CONTEXT_MAX}
          placeholder="Facultatif"
          aria-label="Ce qui a généré l'humeur ou l'émotion"
          className={fieldClass}
          onChange={(event) => setCause(event.target.value)}
        />
      </label>
      <div className="grid grid-cols-5 gap-2" role="group" aria-label="Humeur">
        {MOODS.map((mood) => (
          <button
            key={mood.value}
            type="button"
            aria-label={mood.label}
            className="flex h-14 items-center justify-center rounded-2xl text-3xl leading-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => rememberMood(mood.value)}
          >
            <span aria-hidden="true">{mood.glyph}</span>
          </button>
        ))}
      </div>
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
                rememberEmotion(tag.name, tag.nameKey, time);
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
        <ul className="space-y-3">
          {lines.map((line) => {
            const mood = line.kind === "mood" ? moodByValue(line.mood) : null;
            const label = line.kind === "mood" ? (mood?.label ?? "Humeur") : line.name;
            return (
              <li key={`${line.kind}-${line.id}`} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 text-base">
                    {line.time ? (
                      <span className="tabular-nums text-muted-foreground">{line.time}</span>
                    ) : null}
                    <span className="font-semibold tracking-tight" style={mood ? { color: mood.color } : undefined}>
                      {line.time ? " · " : ""}
                      {line.kind === "mood" ? `${mood?.glyph ?? ""} ${label}` : label}
                    </span>
                  </p>
                  <button
                    type="button"
                    aria-label={line.time ? `Retirer ${label} à ${line.time}` : `Retirer ${label}`}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
                    onClick={() => drop(line)}
                  >
                    <X className="size-4" />
                  </button>
                </div>
                {line.id === "legacy" ? null : (
                  <input
                    key={`${line.id}:${line.context ?? ""}`}
                    defaultValue={line.context ?? ""}
                    maxLength={FEELING_CONTEXT_MAX}
                    placeholder="Ce qui l'a généré"
                    aria-label={`Ce qui a généré ${label}${line.time ? ` à ${line.time}` : ""}`}
                    className={fieldClass}
                    onBlur={(event) => saveLineContext(line, event.target.value)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      <form className="flex gap-2" onSubmit={add}>
        <input
          value={draft}
          maxLength={40}
          placeholder="Un autre mot"
          aria-label="Ajouter une émotion"
          className={`${fieldClass} flex-1`}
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
