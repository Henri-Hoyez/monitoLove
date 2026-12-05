import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ApiKeyForm } from "@/components/api-key-form";
import { AppShell } from "@/components/app-shell";
import { CalendarSettings } from "@/components/calendar-settings";
import { CheckinSettings } from "@/components/checkin-settings";
import { EnergySettings } from "@/components/energy-settings";
import { NotificationSettings } from "@/components/notification-settings";
import { ShortcutSettings } from "@/components/shortcut-settings";
import { TimezoneForm } from "@/components/timezone-form";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth-actions";
import { getCurrentUser } from "@/lib/auth";
import { listCheckinSettings } from "@/lib/checkin-data";
import { listEnergySettings } from "@/lib/energy-data";
import { readShortcutKey } from "@/lib/shortcut-auth";
import { getPrisma } from "@/lib/prisma";
import { pushConfigured } from "@/lib/push";

export const metadata: Metadata = {
  title: "Paramètres",
};

export default function SettingsPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <SettingsPanel />
      </Suspense>
    </AppShell>
  );
}

async function SettingsPanel() {
  const user = await getCurrentUser();
  const row = await getPrisma().userConfig.findUnique({
    where: { id: user.id },
    select: {
      apiKeyHash: true,
      caldavUrl: true,
      caldavUsername: true,
      caldavAppPasswordEncrypted: true,
      caldavCalendarUrl: true,
      defaultTransitionMinutes: true,
      workKeywords: true,
      workWindowStart: true,
      workWindowEnd: true,
      socialWindowStart: true,
      socialWindowEnd: true,
      morningReminderLocalTime: true,
      eveningReminderLocalTime: true,
      evaluationLocalTime: true,
    },
  });
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Paramètres</h1>
        <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Fuseau
        </h2>
        <TimezoneForm timezone={user.timezone} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Check-in
        </h2>
        <CheckinSettings metrics={await listCheckinSettings(user.id)} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Niveau d&apos;énergie
        </h2>
        <EnergySettings rows={await listEnergySettings(user.id)} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Agenda
        </h2>
        <CalendarSettings
          serverUrl={row?.caldavUrl ?? ""}
          username={row?.caldavUsername ?? ""}
          hasPassword={Boolean(row?.caldavAppPasswordEncrypted)}
          hasCalendar={Boolean(row?.caldavCalendarUrl)}
          transition={row?.defaultTransitionMinutes ?? 15}
          keywords={(row?.workKeywords ?? []).join(", ")}
          workStart={row?.workWindowStart ?? "08:00"}
          workEnd={row?.workWindowEnd ?? "18:00"}
          socialStart={row?.socialWindowStart ?? "18:30"}
          socialEnd={row?.socialWindowEnd ?? "00:00"}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Écran de verrouillage
        </h2>
        <ShortcutSettings
          origin={origin}
          initialKey={await readShortcutKey(user.id)}
          activities={(
            await getPrisma().activity.findMany({
              where: { userId: user.id },
              select: { name: true },
              orderBy: { name: "asc" },
            })
          ).map((activity) => activity.name)}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Notifications
        </h2>
        <NotificationSettings
          morning={row?.morningReminderLocalTime ?? ""}
          evening={row?.eveningReminderLocalTime ?? ""}
          evaluation={row?.evaluationLocalTime ?? "21:00"}
          pushReady={pushConfigured()}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clé Home Assistant
        </h2>
        <ApiKeyForm hasKey={Boolean(row?.apiKeyHash)} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Appels
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Remplacez VOTRE_CLE par la clé affichée ci-dessus. Le réveil et le coucher
          prennent l&apos;heure de l&apos;appel, ou un instant dans {"{"}&quot;at&quot;{"}"}.
          La métrique accepte énergie, état psychique, état physique, sommeil (1 à 10),
          minutes de travail, social et sport, des notes, et un événement.
        </p>
        <DocBlock
          title="curl"
          code={`curl -X POST ${origin}/api/v1/ha/wake-up \\
  -H "Authorization: Bearer VOTRE_CLE"

curl -X POST ${origin}/api/v1/ha/sleep \\
  -H "Authorization: Bearer VOTRE_CLE"

curl -X POST ${origin}/api/v1/ha/metric \\
  -H "Authorization: Bearer VOTRE_CLE" \\
  -H "Content-Type: application/json" \\
  -d '{"energyLevel":6,"event":{"type":"IMPORTANT_MOMENT","context":"Appel avec un proche"}}'`}
        />
        <DocBlock
          title="rest_command"
          code={`rest_command:
  monitolove_reveil:
    url: "${origin}/api/v1/ha/wake-up"
    method: POST
    headers:
      authorization: "Bearer VOTRE_CLE"
  monitolove_coucher:
    url: "${origin}/api/v1/ha/sleep"
    method: POST
    headers:
      authorization: "Bearer VOTRE_CLE"
  monitolove_metrique:
    url: "${origin}/api/v1/ha/metric"
    method: POST
    headers:
      authorization: "Bearer VOTRE_CLE"
    content_type: "application/json"
    payload: '{"energyLevel": {{ states("input_number.energie") | int }}}'`}
        />
        <p className="text-sm leading-6 text-muted-foreground">
          Types d&apos;événement : SUICIDAL_IDEATION, IMPORTANT_MOMENT, SPORT, SOCIAL, OTHER.
          Champs du journal : energyLevel, mentalState, physicalState, sleepQuality,
          workMinutes, socialMinutes, sportMinutes, notes, date. Les minutes de travail,
          social et sport apparaissent aussi dans la liste d&apos;activités : Travail parmi
          celles qui coûtent, Social parmi celles qui aident, Sport dans la régulation de
          l&apos;humeur.
        </p>
      </section>

      <form action={logout}>
        <Button type="submit" variant="outline" size="touch" className="w-full">
          Se déconnecter
        </Button>
      </form>
    </div>
  );
}

function DocBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <pre className="overflow-x-auto rounded-2xl bg-card p-4 text-xs leading-5 ring-1 ring-foreground/10">
        <code>{code}</code>
      </pre>
    </div>
  );
}
