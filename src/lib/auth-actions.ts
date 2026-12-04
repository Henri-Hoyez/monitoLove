"use server";

import * as z from "zod";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";

const loginSchema = z.object({
  email: z.email({ error: "Indiquez une adresse courriel valide." }),
  password: z
    .string()
    .min(8, { error: "Le mot de passe doit contenir au moins 8 caractères." }),
});

export type LoginState = {
  error?: string;
};

const dummyHashPromise = bcrypt.hash("not-a-real-password", 12);

export async function login(
  _state: LoginState | null,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error: issue?.message ?? "Vérifiez l'adresse et le mot de passe.",
    };
  }

  const user = await getPrisma().userConfig.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, passwordHash: true },
  });
  const hash = user?.passwordHash ?? (await dummyHashPromise);
  const matches = await bcrypt.compare(parsed.data.password, hash);
  if (!user || !matches) {
    return { error: "Ces identifiants ne correspondent pas." };
  }

  await createSession(user.id);
  redirect("/");
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
