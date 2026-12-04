import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { ShortcutActivity } from "@/components/shortcut-activity";
import { userFromShortcutKey } from "@/lib/shortcut-auth";
import { addedMinutes } from "@/lib/shortcut-minutes";
import { cleanActivityName } from "@/lib/activities";

export const metadata: Metadata = {
  title: "Activité",
};

export default function ShortcutActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; nom?: string; minutes?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Image
        src="/icons/icon-192x192.png"
        alt=""
        width={40}
        height={40}
        className="mb-6 size-10 self-center rounded-[22%]"
        priority
      />
      <Suspense fallback={<p className="text-center text-muted-foreground">Un instant…</p>}>
        <ActivityShortcut searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ActivityShortcut({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; nom?: string; minutes?: string }>;
}) {
  const params = await searchParams;
  const user = await userFromShortcutKey(params.c ?? "");
  const minutes = Number(params.minutes);
  const name = cleanActivityName(params.nom ?? "");
  const duration = addedMinutes(0, minutes);
  const problem = !user
    ? "Ce lien ne fonctionne plus. Ouvrez les paramètres de MonitoLove pour en copier un nouveau."
    : "error" in name
      ? name.error
      : "error" in duration
        ? duration.error
        : "Ce lien est incomplet.";

  if (user && !("error" in name) && !("error" in duration)) {
    return (
      <ShortcutActivity shortcutKey={params.c ?? ""} name={name.name} minutes={duration.minutes} />
    );
  }

  return (
    <div className="space-y-3 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Raccourci arrêté</h1>
      <p className="text-base leading-7 text-muted-foreground">{problem}</p>
    </div>
  );
}
