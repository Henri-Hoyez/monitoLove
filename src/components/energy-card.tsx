export function EnergyCard({ level }: { level: number }) {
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
    </section>
  );
}
