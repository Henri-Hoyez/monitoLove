"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notificationAccess, type NotificationAccess } from "@/lib/notification-access";
import { runEvaluationNow, saveNotificationSettings } from "@/lib/notification-actions";

function NotificationAccessNote({ access }: { access: NotificationAccess }) {
  if (access.kind === "ready") {
    return (
      <p className="text-sm leading-6 text-muted-foreground">
        Sur iPhone, activez les notifications depuis l&apos;icône de l&apos;écran d&apos;accueil.
      </p>
    );
  }
  if (access.kind === "home-screen") {
    return (
      <p className="text-sm leading-6 text-muted-foreground">
        Safari sur iPhone ne reçoit pas les notifications. Ajoutez cette page à l&apos;écran
        d&apos;accueil : Partager, puis Sur l&apos;écran d&apos;accueil. Ouvrez l&apos;icône, puis
        activez les notifications.
      </p>
    );
  }
  if (access.kind === "unsupported") {
    return <p className="text-sm leading-6">Ce navigateur ne reçoit pas les notifications.</p>;
  }
  if (access.kind === "https") {
    return (
      <p className="text-sm leading-6 text-muted-foreground">
        Les notifications demandent une adresse https.{" "}
        <a className="underline" href={access.profileUrl}>
          Téléchargez le certificat
        </a>
        , activez la confiance, puis ouvrez{" "}
        <a className="underline" href={access.httpsUrl}>
          {access.httpsUrl.replace(/^https:\/\//, "")}
        </a>
        .
      </p>
    );
  }
  return (
    <div className="space-y-3 text-sm leading-6 text-muted-foreground">
      <p>
        Safari sur iPhone ne reçoit pas les notifications. Elles arrivent depuis l&apos;icône de
        l&apos;écran d&apos;accueil, à une adresse https.
      </p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          <a className="underline" href={access.profileUrl}>
            Téléchargez le certificat
          </a>
          , installez-le, puis dans Réglages, Général, Informations, Réglages des certificats,
          activez la confiance pour MonitoLove.
        </li>
        <li>
          Ouvrez{" "}
          <a className="underline" href={access.httpsUrl}>
            {access.httpsUrl.replace(/^https:\/\//, "")}
          </a>
          , puis Partager et Sur l&apos;écran d&apos;accueil.
        </li>
        <li>Ouvrez l&apos;icône, puis activez les notifications.</li>
      </ol>
    </div>
  );
}

function applicationServerKey(base64: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output.buffer;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const registration = await navigator.serviceWorker.register("/sw.js");
  return registration.pushManager.getSubscription();
}

export function NotificationSettings({
  morning,
  evening,
  evaluation,
  pushReady,
}: {
  morning: string;
  evening: string;
  evaluation: string;
  pushReady: boolean;
}) {
  const [saved, save, savePending] = useActionState(saveNotificationSettings, null);
  const [ran, run, runPending] = useActionState(runEvaluationNow, null);
  const [enabled, setEnabled] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<NotificationAccess>({ kind: "ready" });

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator &&
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const pushApi =
      "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
    setAccess(
      notificationAccess(
        { secure: window.isSecureContext, ios, standalone, pushApi },
        window.location.href,
      ),
    );
    if (!pushReady || !pushApi || !window.isSecureContext) return;
    currentSubscription()
      .then((subscription) => setEnabled(Boolean(subscription)))
      .catch(() => setEnabled(false));
  }, [pushReady]);

  async function activate() {
    if (!pushReady || busy) return;
    setBusy(true);
    setNote("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setNote("Ouvrez MonitoLove depuis l'icône de l'écran d'accueil, en https.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNote("Les notifications sont refusées dans le navigateur.");
        return;
      }
      const keyResponse = await fetch("/api/push/vapid");
      const keyBody = (await keyResponse.json()) as { publicKey?: string; error?: string };
      if (!keyResponse.ok || !keyBody.publicKey) {
        setNote(keyBody.error || "Les notifications ne sont pas prêtes sur ce serveur.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey(keyBody.publicKey),
      });
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription),
      });
      const body = (await response.json()) as { delivered?: boolean; error?: string };
      if (!response.ok) {
        setNote(body.error || "L'activation n'a pas abouti.");
        return;
      }
      setEnabled(true);
      setNote(body.delivered ? "Les notifications sont activées." : "L'abonnement est enregistré. L'essai n'est pas parti.");
    } catch {
      setNote("L'activation n'a pas abouti.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(subscription),
        });
        await subscription.unsubscribe();
      }
      setEnabled(false);
      setNote("Les notifications sont coupées sur cet appareil.");
    } catch {
      setNote("La coupure n'a pas abouti.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        key={`${morning}:${evening}:${evaluation}`}
        action={save}
        className="space-y-3"
      >
        <label className="flex flex-col gap-2 text-sm">
          Rappel du matin
          <Input type="time" name="morningReminder" defaultValue={morning} step={60} />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Rappel du soir
          <Input type="time" name="eveningReminder" defaultValue={evening} step={60} />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Évaluation du soir
          <Input type="time" name="evaluationTime" defaultValue={evaluation} step={60} required />
        </label>
        <p className="text-sm leading-6 text-muted-foreground">
          Un rappel part à ces heures si une question du check-in est encore sans réponse.
          Une heure vide coupe ce rappel. L&apos;évaluation prépare la proposition de demain
          et prévient quand elle est prête.
        </p>
        {saved?.ok ? <p className="text-sm">Enregistré.</p> : null}
        {saved?.error ? <p className="text-sm">{saved.error}</p> : null}
        <Button type="submit" variant="outline" size="touch" className="w-full" disabled={savePending}>
          {savePending ? "Enregistrement…" : "Enregistrer les heures"}
        </Button>
      </form>

      <div className="space-y-3">
        <NotificationAccessNote access={access} />
        {pushReady ? null : (
          <p className="text-sm">Les notifications ne sont pas prêtes sur ce serveur.</p>
        )}
        {access.kind !== "ready" ? null : enabled ? (
          <Button type="button" variant="outline" size="touch" className="w-full" disabled={busy} onClick={disable}>
            {busy ? "Un instant…" : "Couper les notifications"}
          </Button>
        ) : (
          <Button type="button" size="touch" className="w-full" disabled={!pushReady || busy} onClick={activate}>
            {busy ? "Un instant…" : "Activer les notifications"}
          </Button>
        )}
        {note ? <p className="text-sm">{note}</p> : null}
      </div>

      <form action={run} className="space-y-3">
        <p className="text-sm leading-6 text-muted-foreground">
          Lancer l&apos;évaluation prépare demain tout de suite. Le soir, à l&apos;heure choisie,
          la même vérification part seule.
        </p>
        {ran?.ok && ran.message ? <p className="text-sm">{ran.message}</p> : null}
        {ran?.error ? <p className="text-sm">{ran.error}</p> : null}
        <Button type="submit" variant="outline" size="touch" className="w-full" disabled={runPending}>
          {runPending ? "Évaluation…" : "Lancer l'évaluation"}
        </Button>
      </form>
    </div>
  );
}
