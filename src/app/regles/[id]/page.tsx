import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { RuleForm } from "@/components/rule-form";
import { getCurrentUser } from "@/lib/auth";
import { formValuesFromRule } from "@/lib/rule-form";
import { getPrisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Modifier la règle",
};

export default function EditRulePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <EditRulePanel params={params} />
      </Suspense>
    </AppShell>
  );
}

async function EditRulePanel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const rule = await getPrisma().rule.findFirst({
    where: { id, userId: user.id },
  });
  if (!rule) notFound();

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-3">
        <Link href="/regles" className="text-sm text-muted-foreground">
          Règles
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Modifier la règle</h1>
      </header>
      <RuleForm ruleId={rule.id} values={formValuesFromRule(rule)} />
    </div>
  );
}
