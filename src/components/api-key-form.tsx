"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { rotateApiKey } from "@/lib/journal-actions";

export function ApiKeyForm({ hasKey }: { hasKey: boolean }) {
  const [state, action, pending] = useActionState(rotateApiKey, null);

  return (
    <div className="space-y-3">
      <p className="text-sm leading-6 text-muted-foreground">
        {hasKey
          ? "Une clé est active. En générer une nouvelle retire la précédente."
          : "Aucune clé pour le moment. Home Assistant en a besoin pour écrire ici."}
      </p>
      <form action={action}>
        <Button type="submit" size="touch" disabled={pending}>
          {pending ? "Génération…" : hasKey ? "Nouvelle clé" : "Générer une clé"}
        </Button>
      </form>
      {state?.key ? (
        <div className="space-y-2 rounded-2xl bg-muted/60 p-4">
          <p className="text-sm">Copiez-la maintenant. Elle ne sera plus affichée.</p>
          <p className="font-mono text-sm break-all">{state.key}</p>
          <Button
            type="button"
            variant="outline"
            size="touch"
            onClick={() => navigator.clipboard.writeText(state.key ?? "")}
          >
            Copier
          </Button>
        </div>
      ) : null}
      {state?.error ? <p className="text-sm">{state.error}</p> : null}
    </div>
  );
}
