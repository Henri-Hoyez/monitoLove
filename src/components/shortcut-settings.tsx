"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ensureShortcutKey, rotateShortcutKey } from "@/lib/shortcut-actions";

const DURATIONS = [5, 10] as const;

export function ShortcutSettings({
  origin,
  initialKey,
  activities,
}: {
  origin: string;
  initialKey: string | null;
  activities: string[];
}) {
  const [key, setKey] = useState(initialKey);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");
  const [pending, startTransition] = useTransition();

  function remember(next: { key: string } | { error: string }) {
    if ("error" in next) {
      setNote(next.error);
      return;
    }
    setKey(next.key);
    setNote("");
  }

  async function copy(id: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
    } catch {
      setNote("Le lien n'a pas pu être copié.");
    }
  }

  if (!key) {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-6 text-muted-foreground">
          Un bouton de l&apos;écran de verrouillage peut ouvrir la page d&apos;une idée
          suicidaire, l&apos;humeur et les émotions, ou noter une activité tout de suite.
        </p>
        <Button
          type="button"
          size="touch"
          disabled={pending}
          onClick={() => startTransition(async () => remember(await ensureShortcutKey()))}
        >
          {pending ? "Préparation…" : "Préparer les raccourcis"}
        </Button>
        {note ? <p className="text-sm">{note}</p> : null}
      </div>
    );
  }

  const ideaUrl = `${origin}/raccourci/idee?c=${encodeURIComponent(key)}`;
  const emotionUrl = `${origin}/raccourci/emotions?c=${encodeURIComponent(key)}`;
  const extra = draft.trim();
  const known = activities.some(
    (name) => name.localeCompare(extra, "fr", { sensitivity: "base" }) === 0,
  );
  const names = extra && !known ? [...activities, extra] : activities;

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Sur l&apos;iPhone, créez un raccourci qui ouvre le lien. Ensuite, appui long sur
        l&apos;écran verrouillé, Personnaliser, puis remplacez la lampe ou l&apos;appareil
        photo par ce raccourci.
      </p>
      <ShortcutRow
        title="Idée suicidaire"
        detail="Ouvre la page pour noter la puissance."
        copied={copied === "idee"}
        onCopy={() => copy("idee", ideaUrl)}
      />
      <ShortcutRow
        title="Humeur et émotions"
        detail="Ouvre la page et note l'humeur ou le mot à l'heure choisie."
        copied={copied === "emotions"}
        onCopy={() => copy("emotions", emotionUrl)}
      />
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Activités, notées dès l&apos;ouverture.</p>
        <Input
          value={draft}
          maxLength={60}
          placeholder="Ex: RespiRelax"
          aria-label="Autre activité"
          onChange={(event) => setDraft(event.target.value)}
        />
        {names.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Écrivez un nom pour préparer ses boutons de 5 et 10 minutes.
          </p>
        ) : (
          <ul className="space-y-3">
            {names.map((name) => (
              <li key={name} className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
                <p className="font-medium">{name}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {DURATIONS.map((minutes) => {
                    const id = `${name}-${minutes}`;
                    const url = `${origin}/raccourci/activite?c=${encodeURIComponent(key)}&nom=${encodeURIComponent(name)}&minutes=${minutes}`;
                    return (
                      <Button
                        key={minutes}
                        type="button"
                        variant="outline"
                        size="touch"
                        onClick={() => copy(id, url)}
                      >
                        {copied === id ? "Copié" : `${minutes} min`}
                      </Button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        size="touch"
        className="w-full"
        disabled={pending}
        onClick={() => startTransition(async () => remember(await rotateShortcutKey()))}
      >
        {pending ? "Changement…" : "Changer les liens"}
      </Button>
      <p className="text-sm leading-6 text-muted-foreground">
        Changer les liens arrête les boutons déjà posés sur le téléphone. Il faut alors
        les recopier.
      </p>
      {note ? <p className="text-sm">{note}</p> : null}
    </div>
  );
}

function ShortcutRow({
  title,
  detail,
  copied,
  onCopy,
}: {
  title: string;
  detail: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      <Button type="button" variant="outline" size="touch" className="mt-3 w-full" onClick={onCopy}>
        {copied ? "Lien copié" : "Copier le lien"}
      </Button>
    </div>
  );
}
