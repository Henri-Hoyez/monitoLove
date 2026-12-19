"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const links = [
  { href: "/", label: "Aujourd'hui" },
  { href: "/journal", label: "Journal" },
  { href: "/carte", label: "Carte" },
  { href: "/historique", label: "Historique" },
  { href: "/regles", label: "Règles" },
  { href: "/parametres", label: "Paramètres" },
];

function Nav({ pathname }: { pathname: string | null }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5 rounded-3xl bg-card/80 p-1.5 shadow-[0_12px_40px_oklch(0.45_0.06_322/0.12)] ring-1 ring-foreground/8 backdrop-blur-xl">
        {links.map((link) => {
          const active =
            pathname !== null &&
            (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-2xl px-0.5 py-2.5 text-center text-[0.68rem] leading-tight",
                active ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return <Nav pathname={pathname} />;
}

export function BottomNavFallback() {
  return <Nav pathname={null} />;
}
