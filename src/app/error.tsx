"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5">
      <h1 className="text-2xl font-semibold">Les données ne répondent pas.</h1>
      <p className="text-muted-foreground">
        La base n&apos;est pas joignable pour le moment. Vous pouvez réessayer
        dans un instant.
      </p>
      <Button type="button" size="touch" onClick={() => reset()}>
        Réessayer
      </Button>
    </main>
  );
}
