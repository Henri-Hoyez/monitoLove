"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "cn";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

const links = [
  { href: "/", label: "Aujourd'hui" },
  { href: "/historique", label: "Historique" },
  { href: "/regles", label: "Règles" },
  { href: "/parametres", label: "Paramètres" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <ServiceWorkerRegister />
      <div className="flex flex-1 flex-col pb-28">{children}</div>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-foreground/10 bg-background/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-2xl px-1 py-3 text-center text-[0.8rem] leading-tight",
                  active
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
