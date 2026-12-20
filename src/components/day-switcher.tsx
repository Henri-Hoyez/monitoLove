import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addCivilDays } from "@/lib/civil-time";
import { dayHref } from "@/lib/day-view";

export function DaySwitcher({ day, today }: { day: string; today: string }) {
  const previous = addCivilDays(day, -1);
  const next = addCivilDays(day, 1);

  return (
    <div className="flex items-center justify-between gap-3">
      <Link
        href={dayHref(previous, today)}
        aria-label="Jour précédent"
        className="inline-flex h-11 items-center gap-1 rounded-full pr-2 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-5" />
        Jour précédent
      </Link>
      {day < today ? (
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Aujourd&apos;hui
          </Link>
          <Link
            href={dayHref(next, today)}
            aria-label="Jour suivant"
            className="inline-flex h-11 items-center gap-1 rounded-full pl-2 text-sm text-muted-foreground"
          >
            Jour suivant
            <ChevronRight className="size-5" />
          </Link>
        </div>
      ) : (
        <span className="text-sm text-muted-foreground">Aujourd&apos;hui</span>
      )}
    </div>
  );
}
