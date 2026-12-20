import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ActivitiesPanel } from "@/components/activities-panel";
import { AppShell } from "@/components/app-shell";
import { DayFeed } from "@/components/day-feed";
import { CheckinPanel } from "@/components/checkin-panel";
import { CheckinRhythm } from "@/components/checkin-rhythm";
import { EmotionPicker } from "@/components/emotion-picker";
import { EnergyCard } from "@/components/energy-card";
import { MoodPicker } from "@/components/mood-picker";
import { EventDialog } from "@/components/event-dialog";
import { listTodayActivities } from "@/lib/activities";
import { listTodayCheckin } from "@/lib/checkin-data";
import { nightBounds } from "@/lib/checkin-rhythm";
import { getCurrentUser } from "@/lib/auth";
import { addCivilDays, civilDate, clockValue, formatCivilDate, formatLongDate } from "@/lib/civil-time";
import { ProposalSection } from "@/components/proposal-section";
import { calendarLink } from "@/lib/calendar-config";
import { loadEmotionDay } from "@/lib/emotion-data";
import { loadTodayEnergy } from "@/lib/energy-data";
import { formatStoredLine, readStoredEvents } from "@/lib/planner";
import { getPrisma } from "@/lib/prisma";

export default function Home() {
  return (
    <AppShell feed>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <HomePanel />
      </Suspense>
    </AppShell>
  );
}

async function HomePanel() {
  const user = await getCurrentUser();
  const today = civilDate(user.timezone);
  const yesterday = addCivilDays(today, -1);
  const prisma = getPrisma();

  const [log, previousNight, proposal, activities, account, checkin] = await Promise.all([
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
    }),
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: yesterday } },
      select: { sleepTime: true },
    }),
    prisma.scheduleProposal.findFirst({
      where: {
        userId: user.id,
        status: { in: ["PENDING", "APPROVED", "APPLIED"] },
        targetDate: { gte: today },
      },
      orderBy: [{ targetDate: "asc" }, { createdAt: "desc" }],
    }),
    listTodayActivities(user.id, today),
    prisma.userConfig.findUnique({
      where: { id: user.id },
      select: {
        caldavUsername: true,
        caldavAppPasswordEncrypted: true,
        caldavCalendarUrl: true,
      },
    }),
    listTodayCheckin(user.id, today),
  ]);

  const night = nightBounds(previousNight?.sleepTime ?? null, log?.sleepTime ?? null, log?.wakeTime ?? null);
  const hasNotes = Boolean(log?.notes);

  const tomorrow = addCivilDays(today, 1);
  const proposalTitle =
    proposal?.targetDate === tomorrow
      ? "Pour demain"
      : proposal
        ? `Pour le ${formatCivilDate(proposal.targetDate, user.timezone)}`
        : "";
  const storedEvents = proposal ? readStoredEvents(proposal.proposedEvents) : [];
  const visibleProposal =
    proposal && proposal.status !== "REJECTED"
      ? {
          id: proposal.id,
          heading: proposalTitle,
          summary: proposal.summaryMessage,
          lines: storedEvents.map(formatStoredLine),
          status: proposal.status,
          hasEvents: storedEvents.length > 0,
        }
      : null;

  const energy = await loadTodayEnergy(user.id, user.timezone, today);
  const emotions = await loadEmotionDay(user.id, today, user.timezone);

  return (
    <DayFeed labels={["Moments", "Check-in", "Activités"]}>
      <div className="flex flex-col gap-5 pb-2">
        <header className="flex items-center gap-3">
          <Image
            src="/icons/icon-192x192.png"
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-[22%]"
            priority
          />
          <h1 className="min-w-0 text-[1.65rem] leading-tight font-semibold tracking-tight">
            {capitalizeFirst(formatLongDate(user.timezone))}
          </h1>
        </header>

        <EnergyCard {...energy} />

        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Moments</h2>
          <div className="grid grid-cols-2 gap-3">
            <EventDialog
              type="SUICIDAL_IDEATION"
              label="Idée suicidaire"
              title="Idée suicidaire"
              timeZone={user.timezone}
            />
            <EventDialog
              type="IMPORTANT_MOMENT"
              label="Moment important"
              title="Moment important"
              timeZone={user.timezone}
            />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Humeur</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <MoodPicker initial={log?.mood ?? null} />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Émotions</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <EmotionPicker {...emotions} timeZone={user.timezone} />
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-5 pb-2">
        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Check-in</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <CheckinRhythm
              bed={night.bed ? clockValue(night.bed, user.timezone) : null}
              wake={night.wake ? clockValue(night.wake, user.timezone) : null}
            />
            <CheckinPanel items={checkin} />
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-5 pb-2">
        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Activités</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <ActivitiesPanel activities={activities} />
          </div>
        </section>

        <ProposalSection
          link={calendarLink({
            caldavUsername: account?.caldavUsername ?? null,
            caldavAppPasswordEncrypted: account?.caldavAppPasswordEncrypted ?? null,
            caldavCalendarUrl: account?.caldavCalendarUrl ?? null,
          })}
          proposal={visibleProposal}
        />

        {hasNotes ? (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Notes</h2>
              <Link href="/journal" className="text-sm text-muted-foreground">
                Journal
              </Link>
            </div>
            <p className="text-sm leading-6 whitespace-pre-wrap">{log?.notes}</p>
          </section>
        ) : null}
      </div>
    </DayFeed>
  );
}

function capitalizeFirst(value: string): string {
  return value.charAt(0).toLocaleUpperCase("fr-FR") + value.slice(1);
}
