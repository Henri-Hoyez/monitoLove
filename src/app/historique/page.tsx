import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { EventEdit } from "@/components/event-dialog";
import { HistoryCharts } from "@/components/history-charts";
import { LandmarkCharts } from "@/components/landmark-charts";
import { Button, buttonVariants } from "@/components/ui/button";
import { ACTIVITY_CATEGORY_LABELS } from "@/lib/activity-types";
import { getCurrentUser } from "@/lib/auth";
import { loadHistory, parseWindowDays } from "@/lib/history";
import { eventPower } from "@/lib/history-types";
import { removeEvent } from "@/lib/journal-actions";
import { cn } from "cn";

export const metadata: Metadata = {
  title: "Historique",
};

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; left?: string; right?: string }>;
}) {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <HistoryPanel searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function HistoryPanel({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; left?: string; right?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const days = parseWindowDays(params.days);
  const snapshot = await loadHistory(user.id, user.timezone, days);
  const traces = snapshot.points.filter(
    (point) =>
      point.activities.length > 0 || point.wake || point.sleepTime || point.answers.length > 0,
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight">Historique</h1>
        <div className="grid grid-cols-2 gap-2">
          <WindowLink days={7} current={days} left={params.left} right={params.right} />
          <WindowLink days={30} current={days} left={params.left} right={params.right} />
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Notes
        </h2>
        <HistoryCharts points={snapshot.points} />
      </section>

      {traces.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            Repères
          </h2>
          <LandmarkCharts points={snapshot.points} days={days} leftId={params.left} rightId={params.right} />
          <ul className="space-y-2 text-sm leading-6">
            {[...traces].reverse().map((point) => (
              <li key={point.date}>
                <span className="font-medium">{point.label}</span>
                {" · "}
                {[
                  point.wake ? `réveil ${point.wake}` : null,
                  point.sleepTime ? `coucher ${point.sleepTime}` : null,
                  ...point.answers.map((answer) => `${answer.label} ${answer.value}`),
                  ...point.activities.map(
                    (activity) =>
                      `${activity.name} ${activity.minutes} min, ${ACTIVITY_CATEGORY_LABELS[activity.category]}`,
                  ),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Événements
        </h2>
        <p className="text-sm text-muted-foreground">Du plus récent au plus ancien.</p>
        {snapshot.events.length === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">Aucun événement sur cette période.</p>
        ) : (
          <ul className="space-y-2">
            {snapshot.events.map((event) => (
              <li key={event.id} className="rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {event.date} · {event.time} · {event.label}
                      {eventPower(event.type, event.intensity)}
                    </p>
                    {event.context ? (
                      <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                        {event.context}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-start gap-1">
                    {event.type === "SUICIDAL_IDEATION" || event.type === "IMPORTANT_MOMENT" ? (
                      <EventEdit
                        id={event.id}
                        type={event.type}
                        title={event.label}
                        timeZone={user.timezone}
                        when={event.when}
                        context={event.context}
                        intensity={event.intensity}
                      />
                    ) : null}
                    <form action={removeEvent}>
                      <input type="hidden" name="id" value={event.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Retirer
                      </Button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex gap-2">
        <a
          className={cn(buttonVariants({ variant: "outline", size: "touch" }), "flex-1")}
          href={`/api/export/csv?days=${days}`}
        >
          CSV
        </a>
        <a
          className={cn(buttonVariants({ variant: "outline", size: "touch" }), "flex-1")}
          href={`/api/export/pdf?days=${days}`}
        >
          PDF
        </a>
      </section>
    </div>
  );
}

function WindowLink({
  days,
  current,
  left,
  right,
}: {
  days: 7 | 30;
  current: 7 | 30;
  left?: string;
  right?: string;
}) {
  const active = days === current;
  const params = new URLSearchParams();
  if (days === 30) params.set("days", "30");
  if (left) params.set("left", left);
  if (right) params.set("right", right);
  const query = params.toString();
  return (
    <Link
      href={query ? `/historique?${query}` : "/historique"}
      className={cn(
        "rounded-2xl px-3 py-3 text-center text-sm",
        active ? "bg-primary font-semibold text-primary-foreground" : "bg-card ring-1 ring-foreground/10",
      )}
      aria-current={active ? "page" : undefined}
    >
      {days} jours
    </Link>
  );
}
