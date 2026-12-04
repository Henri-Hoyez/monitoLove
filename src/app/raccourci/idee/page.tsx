import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { ShortcutIdeation } from "@/components/shortcut-ideation";
import { userFromShortcutKey } from "@/lib/shortcut-auth";

export const metadata: Metadata = {
  title: "Idée suicidaire",
};

export default function ShortcutIdeationPage({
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
        <IdeationShortcut searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function IdeationShortcut({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const params = await searchParams;
  const user = await userFromShortcutKey(params.c ?? "");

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

  return <ShortcutIdeation shortcutKey={params.c ?? ""} timeZone={user.timezone} />;
}
