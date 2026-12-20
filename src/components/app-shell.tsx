import { Suspense, type ReactNode } from "react";
import { cn } from "cn";
import { BottomNav, BottomNavFallback } from "@/components/bottom-nav";
import { DocumentLock } from "@/components/document-lock";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

export function AppShell({
  children,
  feed = false,
  bleed = false,
}: {
  children: ReactNode;
  feed?: boolean;
  bleed?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-md flex-col self-center pt-[max(1.25rem,env(safe-area-inset-top))]",
        bleed ? "px-0" : "px-5",
        feed ? "h-dvh overflow-hidden" : "min-h-dvh",
      )}
    >
      <ServiceWorkerRegister />
      {feed ? <DocumentLock /> : null}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          feed ? "pb-[calc(5.25rem+env(safe-area-inset-bottom))]" : "pb-28",
        )}
      >
        {children}
      </div>
      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
