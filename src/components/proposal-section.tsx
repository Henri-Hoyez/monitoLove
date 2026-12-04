"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { ignoreProposal } from "@/lib/journal-actions";
import { applyProposal, prepareTomorrow } from "@/lib/planner-actions";

type ProposalView = {
  id: string;
  heading: string;
  summary: string;
  lines: string[];
  status: "PENDING" | "APPROVED" | "APPLIED";
  hasEvents: boolean;
};

export function ProposalSection({
  proposal,
  link,
}: {
  proposal: ProposalView | null;
  link: "none" | "partial" | "ready";
}) {
  const [prepared, prepare, preparePending] = useActionState(prepareTomorrow, null);
  const [applied, apply, applyPending] = useActionState(applyProposal, null);
  const [ignored, ignore, ignorePending] = useActionState(ignoreProposal, null);
  const pending = preparePending || applyPending || ignorePending;

  if (!proposal) {
    return (
      <section className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="text-lg font-semibold">Demain</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Préparer demain regarde les conditions remplies et pose des horaires libres, dans les
          plages du travail et des amis. Rien n&apos;est écrit dans l&apos;agenda avant validation.
        </p>
        <form action={prepare}>
          <Button type="submit" size="touch" className="w-full" disabled={preparePending}>
            {preparePending ? "Préparation…" : "Préparer demain"}
          </Button>
        </form>
        {prepared?.error ? <p className="text-sm leading-6">{prepared.error}</p> : null}
        {prepared?.message ? <p className="text-sm leading-6">{prepared.message}</p> : null}
      </section>
    );
  }

  const hint =
    link === "partial"
      ? "Le calendrier de destination n'est pas choisi. Valider ne l'écrit pas."
      : link === "none"
        ? "L'agenda Apple n'est pas relié. Valider ne l'écrit pas."
        : "";

  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="text-lg font-semibold">{proposal.heading}</h2>
      <p className="text-sm leading-6">{proposal.summary}</p>
      {proposal.lines.length > 0 ? (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {proposal.lines.map((line, index) => (
            <li key={`${index}-${line}`}>{line}</li>
          ))}
        </ul>
      ) : null}
      {proposal.status === "APPLIED" ? <p className="text-sm leading-6">Écrit dans l&apos;agenda.</p> : null}
      {proposal.status === "APPROVED" && !proposal.hasEvents ? (
        <p className="text-sm leading-6 text-muted-foreground">Noté. Rien n&apos;était à écrire.</p>
      ) : null}
      {proposal.status === "PENDING" || (proposal.status === "APPROVED" && proposal.hasEvents) ? (
        <div className="flex flex-col gap-2">
          <form action={apply}>
            <input type="hidden" name="id" value={proposal.id} />
            <Button type="submit" size="touch" className="w-full" disabled={pending}>
              {applyPending ? "Écriture…" : "Valider et écrire dans l'agenda"}
            </Button>
          </form>
          {proposal.status === "PENDING" ? (
            <form action={ignore}>
              <input type="hidden" name="id" value={proposal.id} />
              <Button type="submit" variant="outline" size="touch" className="w-full" disabled={pending}>
                {ignorePending ? "Un instant…" : "Ignorer"}
              </Button>
            </form>
          ) : null}
          {proposal.status === "PENDING" ? (
            <form action={prepare}>
              <Button type="submit" variant="ghost" size="touch" className="w-full" disabled={pending}>
                {preparePending ? "Préparation…" : "Recalculer"}
              </Button>
            </form>
          ) : null}
          {proposal.status === "PENDING" && hint ? (
            <p className="text-sm leading-6 text-muted-foreground">{hint}</p>
          ) : null}
        </div>
      ) : null}
      {applied?.error ? <p className="text-sm leading-6">{applied.error}</p> : null}
      {ignored?.error ? <p className="text-sm leading-6">{ignored.error}</p> : null}
      {prepared?.error ? <p className="text-sm leading-6">{prepared.error}</p> : null}
      {prepared?.message ? <p className="text-sm leading-6">{prepared.message}</p> : null}
    </section>
  );
}
