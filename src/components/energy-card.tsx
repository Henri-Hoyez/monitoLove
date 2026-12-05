import { formatEnergyEffect, type EnergyReading } from "@/lib/energy";

export function EnergyCard({ level, today, yesterday, lines }: EnergyReading) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        Niveau d&apos;énergie
      </h2>
      <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <p className="text-4xl font-semibold tabular-nums tracking-tight">{level}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          0, plus que critique. 100, un état correct.
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${level}%` }} />
        </div>
        {yesterday != null ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Moyenne de la veille ({yesterday}) et d&apos;aujourd&apos;hui ({today}).
          </p>
        ) : null}
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {lines.length === 0
            ? "Rien n'a pesé aujourd'hui."
            : lines.map((line) => `${line.label} ${formatEnergyEffect(line.effect)}`).join(" · ")}
        </p>
      </div>
    </section>
  );
}
