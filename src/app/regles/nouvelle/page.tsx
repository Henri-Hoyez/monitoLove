import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { RuleForm } from "@/components/rule-form";
import { emptyRuleForm } from "@/lib/rule-form";

export const metadata: Metadata = {
  title: "Nouvelle règle",
};

export default function NewRulePage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-muted-foreground">Un instant…</p>}>
        <div className="flex flex-col gap-8">
          <header className="space-y-3">
            <Link href="/regles" className="text-sm text-muted-foreground">
              Règles
            </Link>
            <h1 className="text-3xl font-semibold tracking-tight">Nouvelle règle</h1>
          </header>
          <RuleForm ruleId="" values={emptyRuleForm} />
        </div>
      </Suspense>
    </AppShell>
  );
}
