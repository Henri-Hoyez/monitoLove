"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CalendarActionState } from "@/lib/action-state";
import { ICLOUD_CALDAV_SERVER } from "@/lib/calendar-config";
import {
  disconnectCalendar,
  lookupCalendars,
  saveCalendarChoice,
  saveCalendarSettings,
} from "@/lib/planner-actions";

export function CalendarSettings({
  serverUrl,
  username,
  hasPassword,
  hasCalendar,
  transition,
  keywords,
  workStart,
  workEnd,
  socialStart,
  socialEnd,
}: {
  serverUrl: string;
  username: string;
  hasPassword: boolean;
  hasCalendar: boolean;
  transition: number;
  keywords: string;
  workStart: string;
  workEnd: string;
  socialStart: string;
  socialEnd: string;
}) {
  const [saved, save, savePending] = useActionState(saveCalendarSettings, null);
  const [found, look, lookPending] = useActionState(lookupCalendars, null);
  const [chosen, choose, choosePending] = useActionState(saveCalendarChoice, null);
  const [removed, disconnect, disconnectPending] = useActionState(disconnectCalendar, null);

  return (
    <div className="space-y-6">
      <form
        key={`${username}:${hasPassword}:${hasCalendar}:${workStart}:${workEnd}:${socialStart}:${socialEnd}`}
        action={save}
        className="space-y-3"
      >
        <label className="flex flex-col gap-2 text-sm">
          Serveur
          <Input name="serverUrl" defaultValue={serverUrl || ICLOUD_CALDAV_SERVER} autoComplete="off" required />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Identifiant Apple
          <Input name="username" defaultValue={username} autoComplete="username" />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Mot de passe d&apos;application
          <Input name="appPassword" type="password" autoComplete="off" />
        </label>
        <p className="text-sm leading-6 text-muted-foreground">
          Il se crée dans le compte Apple, section Sécurité. Il reste chiffré et n&apos;est pas
          réaffiché.
          {hasPassword ? " Un mot de passe est déjà enregistré. Laissez le champ vide pour le garder." : ""}
        </p>
        <fieldset className="space-y-2">
          <legend className="text-sm">Travail</legend>
          <div className="flex items-center gap-2">
            <Input
              className="min-w-0 flex-1"
              type="time"
              name="workStart"
              defaultValue={workStart}
              step={60}
              required
            />
            <span className="text-sm">à</span>
            <Input className="min-w-0 flex-1" type="time" name="workEnd" defaultValue={workEnd} step={60} required />
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            Les moments qui coûtent se posent dans cette plage.
          </p>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm">Amis</legend>
          <div className="flex items-center gap-2">
            <Input
              className="min-w-0 flex-1"
              type="time"
              name="socialStart"
              defaultValue={socialStart}
              step={60}
              required
            />
            <span className="text-sm">à</span>
            <Input
              className="min-w-0 flex-1"
              type="time"
              name="socialEnd"
              defaultValue={socialEnd}
              step={60}
              required
            />
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            Les moments qui rechargent se posent dans cette plage. 00:00 en fin de plage veut dire minuit.
          </p>
        </fieldset>
        <label className="flex flex-col gap-2 text-sm">
          Minutes de temps calme
          <Input
            name="transition"
            type="number"
            min={0}
            max={120}
            defaultValue={transition}
            inputMode="numeric"
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Mots du travail
          <Input name="keywords" defaultValue={keywords} autoComplete="off" />
        </label>
        <p className="text-sm leading-6 text-muted-foreground">
          Ces mots reconnaissent les rendez-vous déjà comptés comme du travail. Les temps calmes
          se placent avant et après un nouveau bloc de travail. Séparez les mots par des virgules.
        </p>
        <Status state={saved} doneLabel="Enregistré." />
        <Button type="submit" variant="outline" size="touch" className="w-full" disabled={savePending}>
          {savePending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>

      <form action={look} className="space-y-3">
        <Status state={found} doneLabel="" />
        <Button type="submit" variant="outline" size="touch" className="w-full" disabled={lookPending}>
          {lookPending ? "Recherche…" : "Chercher les calendriers"}
        </Button>
      </form>

      {found?.calendars && found.calendars.length > 0 ? (
        <form action={choose} className="space-y-3">
          <fieldset className="space-y-2">
            <legend className="text-sm">Calendrier pour l&apos;écriture</legend>
            {found.calendars.map((calendar) => (
              <label key={calendar.url} className="flex items-start gap-3 text-sm leading-6">
                <input className="mt-1" type="radio" name="calendarUrl" value={calendar.url} required />
                <span>{calendar.name}</span>
              </label>
            ))}
          </fieldset>
          <Status state={chosen} doneLabel="Calendrier choisi." />
          <Button type="submit" size="touch" className="w-full" disabled={choosePending}>
            {choosePending ? "Enregistrement…" : "Utiliser ce calendrier"}
          </Button>
        </form>
      ) : null}

      {hasCalendar ? (
        <p className="text-sm leading-6">Un calendrier est choisi pour l&apos;écriture.</p>
      ) : (
        <p className="text-sm leading-6 text-muted-foreground">
          Aucun calendrier n&apos;est choisi pour l&apos;écriture.
        </p>
      )}

      {hasPassword || username || hasCalendar ? (
        <form action={disconnect} className="space-y-3">
          <Status state={removed} doneLabel="Lien retiré." />
          <Button type="submit" variant="ghost" size="touch" className="w-full" disabled={disconnectPending}>
            {disconnectPending ? "Retrait…" : "Retirer le lien"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function Status({ state, doneLabel }: { state: CalendarActionState | null; doneLabel: string }) {
  if (state?.error) return <p className="text-sm leading-6">{state.error}</p>;
  if (state?.ok && doneLabel) return <p className="text-sm leading-6">{doneLabel}</p>;
  return null;
}
