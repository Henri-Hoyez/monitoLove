import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ThoughtCanvas } from "@/components/thought-canvas";
import { getCurrentUser } from "@/lib/auth";
import { loadThoughtMap } from "@/lib/thought-data";

export const metadata: Metadata = {
  title: "Système de pensée",
};

export default function CartePage() {
  return (
    <AppShell feed bleed>
      <Suspense fallback={<p className="px-5 text-muted-foreground">Un instant…</p>}>
        <CartePanel />
      </Suspense>
    </AppShell>
  );
}

async function CartePanel() {
  const user = await getCurrentUser();
  const map = await loadThoughtMap(user.id);
  return <ThoughtCanvas initialNodes={map.nodes} initialLinks={map.links} />;
}
