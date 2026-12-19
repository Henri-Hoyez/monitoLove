import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { EmotionPicker } from "@/components/emotion-picker";
import { JournalEditor } from "@/components/journal-editor";
import { getCurrentUser } from "@/lib/auth";
import { civilDate, formatCivilDate } from "@/lib/civil-time";
import { loadEmotionDay, loadJournalMemory } from "@/lib/emotion-data";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Journal",
};

export default function JournalPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <JournalPanel />
      </Suspense>
    </AppShell>
  );
}

async function JournalPanel() {
  const user = await getCurrentUser();
  const today = civilDate(user.timezone);
  const [log, emotions, earlier] = await Promise.all([
    getPrisma().dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      select: { notes: true },
    }),
    loadEmotionDay(user.id, today, user.timezone),
    loadJournalMemory(user.id, user.timezone, today),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Journal</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Ce n&apos;est pas un moment important. Vous pouvez poser une pensée, ou partir d&apos;une piste.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Émotions
        </h2>
        <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
          <EmotionPicker {...emotions} timeZone={user.timezone} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Aujourd&apos;hui
        </h2>
        <JournalEditor initial={log?.notes ?? ""} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Jours précédents
        </h2>
        {earlier.length === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">Les textes déjà écrits restent ici.</p>
        ) : (
          <ul className="space-y-3">
            {earlier.map((entry) => (
              <li key={entry.date} className="rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10">
                <p className="text-base font-semibold tracking-tight">
                  {formatCivilDate(entry.date, user.timezone)}
                </p>
                {entry.emotions.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {entry.emotions.map((emotion) => (
                      <li key={emotion} className="text-sm leading-6 text-muted-foreground">
                        {emotion}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {entry.notes ? (
                  <p className="mt-2 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                    {entry.notes}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
