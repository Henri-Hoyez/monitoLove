"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { parseRuleForm, type RuleFormValues } from "@/lib/rule-form";
import { getPrisma } from "@/lib/prisma";

function readForm(formData: FormData): RuleFormValues {
  return {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    isActive: formData.get("active") === "1",
    evaluationType: String(formData.get("evaluationType") ?? "") as RuleFormValues["evaluationType"],
    metric: String(formData.get("metric") ?? "") as RuleFormValues["metric"],
    operator: String(formData.get("operator") ?? "") as RuleFormValues["operator"],
    threshold: String(formData.get("threshold") ?? ""),
    windowDays: String(formData.get("windowDays") ?? ""),
    actionType: String(formData.get("actionType") ?? "") as RuleFormValues["actionType"],
    minutes: String(formData.get("minutes") ?? ""),
    slotDuration: String(formData.get("slotDuration") ?? ""),
    title: String(formData.get("title") ?? ""),
  };
}

function isUniqueName(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function saveRule(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const parsed = parseRuleForm(readForm(formData));
  if ("error" in parsed) return { error: parsed.error };
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  const prisma = getPrisma();
  try {
    if (id) {
      const updated = await prisma.rule.updateMany({
        where: { id, userId: user.id },
        data: parsed.data,
      });
      if (updated.count === 0) return { error: "Cette règle n'est plus là." };
    } else {
      await prisma.rule.create({ data: { userId: user.id, ...parsed.data } });
    }
  } catch (error) {
    if (isUniqueName(error)) return { error: "Ce nom est déjà utilisé." };
    throw error;
  }
  revalidatePath("/regles");
  redirect("/regles");
}

export async function setRuleActive(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await getPrisma().rule.updateMany({
    where: { id, userId: user.id },
    data: { isActive: formData.get("active") === "1" },
  });
  revalidatePath("/regles");
}

export async function removeRule(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await getPrisma().rule.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/regles");
}
