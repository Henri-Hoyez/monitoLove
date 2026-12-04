import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { deleteSession, readSession } from "@/lib/session";

export type CurrentUser = {
  id: string;
  email: string;
  timezone: string;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const session = await readSession();
  if (!session) redirect("/login");

  const user = await getPrisma().userConfig.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, timezone: true },
  });

  if (!user) {
    await deleteSession();
    redirect("/login");
  }

  return user;
});
