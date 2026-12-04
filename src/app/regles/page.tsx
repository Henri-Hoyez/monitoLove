import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { describeAction, describeObservation, describeRule } from "@/lib/rule-copy";
import { removeRule, setRuleActive } from "@/lib/rule-actions";
import type { RuleDefinition } from "@/lib/rule-model";
import { loadDayFacts } from "@/lib/rules-data";
import { evaluateRules } from "@/lib/rules-engine";
import { getPrisma } from "@/lib/prisma";
import { cn } from "cn";

export const metadata: Metadata = {
  title: "Règles",
};

export default function RulesPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <RulesPanel />
      </Suspense>
    </AppShell>
  );
}

async function RulesPanel() {
  const user = await getCurrentUser();
  const rules = await getPrisma().rule.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  const span = rules.reduce((max, rule) => Math.max(max, rule.windowDays), 1);
  const facts = await loadDayFacts(user.id, user.timezone, span);
  const definitions: RuleDefinition[] = rules.map((rule) => ({
    id: rule.id,
    isActive: rule.isActive,
    evaluationType: rule.evaluationType,
    metric: rule.metric,
    operator: rule.operator,
    threshold: rule.threshold,
    windowDays: rule.windowDays,
  }));
  const results = new Map(
    evaluateRules({
      rules: definitions,
      days: facts.days,
      referenceDate: facts.referenceDate,
    }).map((result) => [result.id, result]),
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Règles</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Chaque règle dit si sa condition est remplie aujourd&apos;hui. Préparer demain, sur
          l&apos;accueil, en fait une proposition d&apos;horaires.
        </p>
      </header>

      {rules.length === 0 ? (
        <p className="text-sm leading-6 text-muted-foreground">Aucune règle pour le moment.</p>
      ) : (
        <ul className="space-y-3">
          {rules.map((rule) => {
            const result = results.get(rule.id);
            return (
              <li key={rule.id} className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
                <div className="space-y-2">
                  <h2 className="text-lg font-semibold">{rule.name}</h2>
                  <p className="text-sm leading-6">{rule.description}</p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {describeRule(rule)} {describeAction(rule.actionType, rule.actionParams)}
                  </p>
                  <p className="text-sm leading-6">
                    {result ? describeObservation(result.observation) : "Il manque des jours pour conclure."}
                    {result?.matched ? " La condition est remplie." : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/regles/${rule.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Modifier
                  </Link>
                  <form action={setRuleActive}>
                    <input type="hidden" name="id" value={rule.id} />
                    <input type="hidden" name="active" value={rule.isActive ? "0" : "1"} />
                    <Button type="submit" variant="outline" size="sm">
                      {rule.isActive ? "Mettre en pause" : "Reprendre"}
                    </Button>
                  </form>
                  <form action={removeRule}>
                    <input type="hidden" name="id" value={rule.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Retirer
                    </Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        href="/regles/nouvelle"
        className={cn(buttonVariants({ size: "touch" }), "w-full")}
      >
        Nouvelle règle
      </Link>
    </div>
  );
}
