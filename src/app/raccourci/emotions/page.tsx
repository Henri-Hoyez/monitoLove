import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { EmotionPicker } from "@/components/emotion-picker";
import { loadEmotionDay } from "@/lib/emotion-data";
import { civilDate } from "@/lib/civil-time";
import {
  forgetShortcutEmotion,
  noteShortcutEmotion,
  removeShortcutEmotion,
} from "@/lib/shortcut-actions";
import { userFromShortcutKey } from "@/lib/shortcut-auth";

export const metadata: Metadata = {
  title: "Émotions",
};

export default function ShortcutEmotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Image
        src="/icons/icon-192x192.png"
        alt=""
        width={40}
        height={40}
        className="mb-6 size-10 rounded-[22%]"
        priority
      />
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <EmotionsShortcut searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EmotionsShortcut({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const params = await searchParams;
  const key = params.c ?? "";
  const user = await userFromShortcutKey(key);

  if (!user) {
    return (
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Raccourci arrêté</h1>
        <p className="text-base leading-7 text-muted-foreground">
          Ce lien ne fonctionne plus. Ouvrez les paramètres de MonitoLove pour en copier un
          nouveau.
        </p>
      </div>
    );
  }

  const day = await loadEmotionDay(user.id, civilDate(user.timezone), user.timezone);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold tracking-tight">Émotions</h1>
      <EmotionPicker
        {...day}
        timeZone={user.timezone}
        actions={{
          note: noteShortcutEmotion.bind(null, key),
          remove: removeShortcutEmotion.bind(null, key),
          forget: forgetShortcutEmotion.bind(null, key),
        }}
      />
    </div>
  );
}
