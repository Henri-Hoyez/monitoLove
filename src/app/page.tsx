import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ActivitiesPanel } from "@/components/activities-panel";
import { AppShell } from "@/components/app-shell";
import { DayFeed } from "@/components/day-feed";
import { DaySwitcher } from "@/components/day-switcher";
import { CheckinPanel } from "@/components/checkin-panel";
import { CheckinRhythm } from "@/components/checkin-rhythm";
import { EnergyCard } from "@/components/energy-card";
import { FeelingPicker } from "@/components/feeling-picker";
import { EventDialog } from "@/components/event-dialog";
import { listTodayActivities } from "@/lib/activities";
import { listTodayCheckin } from "@/lib/checkin-data";
import { nightBounds } from "@/lib/checkin-rhythm";
import { getCurrentUser } from "@/lib/auth";
import { addCivilDays, civilDate, clockValue, formatCivilDate, formatLongCivilDate } from "@/lib/civil-time";
import { resolveViewedDay } from "@/lib/day-view";
import { ProposalSection } from "@/components/proposal-section";
import { calendarLink } from "@/lib/calendar-config";
import { loadEmotionDay } from "@/lib/emotion-data";
import { loadTodayEnergy } from "@/lib/energy-data";
import { loadMoodDay } from "@/lib/mood-data";
import { formatStoredLine, readStoredEvents } from "@/lib/planner";
import { getPrisma } from "@/lib/prisma";

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ jour?: string | string[] }>;
}) {
  return (
    <AppShell feed>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <HomePanel searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function HomePanel({
  searchParams,
}: {
  searchParams: Promise<{ jour?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  const today = civilDate(user.timezone);
  const params = await searchParams;
  const day = resolveViewedDay(params.jour, today);
  const yesterday = addCivilDays(day, -1);
  const prisma = getPrisma();

  const [log, previousNight, proposal, activities, account, checkin] = await Promise.all([
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: day } },
    }),
    prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: yesterday } },
      select: { sleepTime: true },
    }),
    day === today
      ? prisma.scheduleProposal.findFirst({
          where: {
            userId: user.id,
            status: { in: ["PENDING", "APPROVED", "APPLIED"] },
            targetDate: { gte: today },
          },
          orderBy: [{ targetDate: "asc" }, { createdAt: "desc" }],
        })
      : Promise.resolve(null),
    listTodayActivities(user.id, day),
    prisma.userConfig.findUnique({
      where: { id: user.id },
      select: {
        caldavUsername: true,
        caldavAppPasswordEncrypted: true,
        caldavCalendarUrl: true,
      },
    }),
    listTodayCheckin(user.id, day),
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

  const energy = await loadTodayEnergy(user.id, user.timezone, day);
  const [emotions, moods] = await Promise.all([
    loadEmotionDay(user.id, day, user.timezone),
    loadMoodDay(user.id, day, user.timezone),
  ]);

  return (
    <DayFeed labels={["Moments", "Check-in", "Activités"]}>
      <div className="flex flex-col gap-5 pb-2">
        <header className="space-y-2">
          <div className="flex items-center gap-3">
            <Image
              src="/icons/icon-192x192.png"
              alt=""
              width={40}
              height={40}
              className="size-10 shrink-0 rounded-[22%]"
              priority
            />
            <h1 className="min-w-0 text-[1.65rem] leading-tight font-semibold tracking-tight">
              {capitalizeFirst(formatLongCivilDate(day, user.timezone))}
            </h1>
          </div>
          <DaySwitcher day={day} today={today} />
        </header>

        <EnergyCard level={energy.level} />

        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Moments</h2>
          <div className="grid grid-cols-2 gap-3">
            <EventDialog
              key={`ideation-${day}`}
              type="SUICIDAL_IDEATION"
              label="Idée suicidaire"
              title="Idée suicidaire"
              timeZone={user.timezone}
              day={day}
            />
            <EventDialog
              key={`moment-${day}`}
              type="IMPORTANT_MOMENT"
              label="Moment important"
              title="Moment important"
              timeZone={user.timezone}
              day={day}
            />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            Humeur et émotions
          </h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <FeelingPicker
              key={day}
              tags={emotions.tags}
              moods={moods.notes}
              emotions={emotions.notes}
              timeZone={user.timezone}
              date={day}
            />
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-5 pb-2">
        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Check-in</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <CheckinRhythm
              key={`rhythm-${day}`}
              bed={night.bed ? clockValue(night.bed, user.timezone) : null}
              wake={night.wake ? clockValue(night.wake, user.timezone) : null}
              date={day}
            />
            <CheckinPanel key={`checkin-${day}`} items={checkin} date={day} />
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-5 pb-2">
        <section className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Activités</h2>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <ActivitiesPanel key={day} activities={activities} date={day} />
          </div>
        </section>

        {day === today ? (
          <ProposalSection
            link={calendarLink({
              caldavUsername: account?.caldavUsername ?? null,
              caldavAppPasswordEncrypted: account?.caldavAppPasswordEncrypted ?? null,
              caldavCalendarUrl: account?.caldavCalendarUrl ?? null,
            })}
            proposal={visibleProposal}
          />
        ) : null}

        {hasNotes ? (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Notes</h2>
              {day === today ? (
                <Link href="/journal" className="text-sm text-muted-foreground">
                  Journal
                </Link>
              ) : null}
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
