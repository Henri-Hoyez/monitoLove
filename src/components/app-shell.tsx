import { Suspense, type ReactNode } from "react";
import { BottomNav, BottomNavFallback } from "@/components/bottom-nav";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <ServiceWorkerRegister />
      <div className="flex flex-1 flex-col pb-28">{children}</div>
      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
