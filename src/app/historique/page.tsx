import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { HistoryCharts } from "@/components/history-charts";
import { Button, buttonVariants } from "@/components/ui/button";
import { ACTIVITY_CATEGORY_LABELS } from "@/lib/activity-types";
import { getCurrentUser } from "@/lib/auth";
import { loadHistory, parseWindowDays } from "@/lib/history";
import { removeEvent } from "@/lib/journal-actions";
import { cn } from "cn";

export const metadata: Metadata = {
  title: "Historique",
};

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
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
  searchParams: Promise<{ days?: string }>;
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
          <WindowLink days={7} current={days} />
          <WindowLink days={30} current={days} />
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
                    </p>
                    {event.context ? (
                      <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                        {event.context}
                      </p>
                    ) : null}
                  </div>
                  <form action={removeEvent}>
                    <input type="hidden" name="id" value={event.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Retirer
                    </Button>
                  </form>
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

function WindowLink({ days, current }: { days: 7 | 30; current: 7 | 30 }) {
  const active = days === current;
  return (
    <Link
      href={days === 7 ? "/historique" : "/historique?days=30"}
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
