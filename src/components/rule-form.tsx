"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveRule } from "@/lib/rule-actions";
import {
  ACTION_LABELS,
  EVALUATION_LABELS,
  METRIC_LABELS,
  OPERATOR_LABELS,
} from "@/lib/rule-copy";
import type { RuleFormValues } from "@/lib/rule-form";
import {
  ACTION_TYPES,
  COMPARISON_OPERATORS,
  EVALUATION_TYPES,
  isActionType,
  isEvaluationType,
  isRuleMetric,
  isScoreMetric,
  RULE_METRICS,
} from "@/lib/rule-model";

const controlClassName =
  "h-12 w-full rounded-lg border border-input bg-transparent px-3.5 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function RuleForm({ ruleId, values }: { ruleId: string; values: RuleFormValues }) {
  const [state, action, pending] = useActionState(saveRule, null);
  const [evaluationType, setEvaluationType] = useState(values.evaluationType);
  const [metric, setMetric] = useState(values.metric);
  const [actionType, setActionType] = useState(values.actionType);
  const [windowDays, setWindowDays] = useState(values.windowDays);
  const instantScore = evaluationType === "INSTANT" && isScoreMetric(metric);
  const days = instantScore ? "1" : windowDays;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={ruleId} />
      <label className="block space-y-2 text-sm">
        <span className="text-muted-foreground">Nom</span>
        <Input name="name" defaultValue={values.name} maxLength={80} required />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-muted-foreground">Ce qu&apos;elle surveille</span>
        <textarea
          name="description"
          defaultValue={values.description}
          maxLength={500}
          required
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        />
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="active"
          value="1"
          defaultChecked={values.isActive}
          className="size-5 accent-[var(--primary)]"
        />
        Active
      </label>

      <fieldset className="space-y-4">
        <legend className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Condition
        </legend>
        <label className="block space-y-2 text-sm">
          <span className="text-muted-foreground">Lecture</span>
          <select
            name="evaluationType"
            className={controlClassName}
            value={evaluationType}
            onChange={(event) => {
              if (isEvaluationType(event.target.value)) setEvaluationType(event.target.value);
            }}
          >
            {EVALUATION_TYPES.map((item) => (
              <option key={item} value={item}>
                {EVALUATION_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-2 text-sm">
          <span className="text-muted-foreground">Indicateur</span>
          <select
            name="metric"
            className={controlClassName}
            value={metric}
            onChange={(event) => {
              if (isRuleMetric(event.target.value)) setMetric(event.target.value);
            }}
          >
            {RULE_METRICS.map((item) => (
              <option key={item} value={item}>
                {METRIC_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-2 text-sm">
            <span className="text-muted-foreground">Comparaison</span>
            <select name="operator" className={controlClassName} defaultValue={values.operator}>
              {COMPARISON_OPERATORS.map((item) => (
                <option key={item} value={item}>
                  {OPERATOR_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-2 text-sm">
            <span className="text-muted-foreground">Seuil</span>
            <Input name="threshold" inputMode="decimal" defaultValue={values.threshold} required />
          </label>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="text-muted-foreground">Jours</span>
          <Input
            name="windowDays"
            inputMode="numeric"
            value={days}
            readOnly={instantScore}
            onChange={(event) => setWindowDays(event.target.value)}
          />
          <span className="block leading-6 text-muted-foreground">
            {evaluationType === "INSTANT"
              ? "1 lit la journée en cours. Davantage additionne les idées ou les minutes."
              : "Le nombre de jours lus ensemble."}
          </span>
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Action notée
        </legend>
        <label className="block space-y-2 text-sm">
          <span className="text-muted-foreground">Suite prévue</span>
          <select
            name="actionType"
            className={controlClassName}
            value={actionType}
            onChange={(event) => {
              if (isActionType(event.target.value)) setActionType(event.target.value);
            }}
          >
            {ACTION_TYPES.map((item) => (
              <option key={item} value={item}>
                {ACTION_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
        {actionType === "REDUCE_WORK" || actionType === "INCREASE_WORK" ? (
          <label className="block space-y-2 text-sm">
            <span className="text-muted-foreground">Minutes</span>
            <Input name="minutes" inputMode="numeric" defaultValue={values.minutes} />
          </label>
        ) : null}
        {actionType === "ADD_SOCIAL_SLOT" || actionType === "ADD_CALM_SLOT" ? (
          <>
            <label className="block space-y-2 text-sm">
              <span className="text-muted-foreground">Titre du créneau</span>
              <Input name="title" defaultValue={values.title} maxLength={80} />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="text-muted-foreground">Durée en minutes</span>
              <Input name="slotDuration" inputMode="numeric" defaultValue={values.slotDuration} />
            </label>
          </>
        ) : null}
      </fieldset>

      {state?.error ? <p className="text-sm">{state.error}</p> : null}
      <Button type="submit" size="touch" className="w-full" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
