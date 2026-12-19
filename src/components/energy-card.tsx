import { formatEnergyEffect, type EnergyReading } from "@/lib/energy";

export function EnergyCard({ level, today, yesterday, lines }: EnergyReading) {
  const detail =
    lines.length === 0
      ? "Rien n'a pesé aujourd'hui."
      : lines.map((line) => `${line.label} ${formatEnergyEffect(line.effect)}`).join(" · ");

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Niveau d&apos;énergie
        </h2>
        <p className="text-3xl font-semibold tabular-nums tracking-tight">{level}</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${level}%` }} />
      </div>
      <p className="mt-1.5 text-sm leading-5 text-muted-foreground">
        0, plus que critique. 100, un état correct.
      </p>
      <p className="text-sm leading-5 text-muted-foreground">
        {yesterday != null ? `Moyenne de la veille (${yesterday}) et d'aujourd'hui (${today}). ` : ""}
        {detail}
      </p>
    </section>
  );
}
