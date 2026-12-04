"use server";

import { revalidatePath } from "next/cache";
import type { ActionState, CalendarActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import {
  calendarLink,
  ICLOUD_CALDAV_SERVER,
  parseCalendarUrl,
  parseServerUrl,
  parseTransitionMinutes,
  parseWorkKeywords,
} from "@/lib/calendar-config";
import { connectCalDav, listCalendars, writeStoredEvents } from "@/lib/caldav";
import { clockField, parseWindowFields, readStoredEvents } from "@/lib/planner";
import { createTomorrowProposal } from "@/lib/prepare-proposal";
import { getPrisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret";

function refreshAgenda() {
  revalidatePath("/");
  revalidatePath("/parametres");
  revalidatePath("/regles");
}

export async function saveCalendarSettings(
  _state: CalendarActionState | null,
  formData: FormData,
): Promise<CalendarActionState> {
  const user = await getCurrentUser();
  const serverUrl = parseServerUrl(String(formData.get("serverUrl") ?? ""));
  if (!serverUrl) return { error: "L'adresse du serveur doit commencer par https." };
  const username = String(formData.get("username") ?? "").trim().replace(/\s+/g, " ");
  if (username.length > 200) return { error: "L'identifiant est trop long." };
  const password = String(formData.get("appPassword") ?? "").replace(/\s/g, "");
  if (password.length > 200) return { error: "Le mot de passe d'application est trop long." };
  const transition = parseTransitionMinutes(String(formData.get("transition") ?? ""));
  if (transition == null) return { error: "Le temps calme va de 0 à 120 minutes." };
  const keywords = parseWorkKeywords(String(formData.get("keywords") ?? ""));
  if (!keywords) return { error: "Les mots du travail tiennent en 12 entrées de 40 caractères." };
  const workWindow = parseWindowFields(String(formData.get("workStart") ?? ""), String(formData.get("workEnd") ?? ""));
  const socialWindow = parseWindowFields(
    String(formData.get("socialStart") ?? ""),
    String(formData.get("socialEnd") ?? ""),
  );
  if (!workWindow || !socialWindow) {
    return { error: "Chaque plage a un début et une fin plus tardive. 00:00 en fin de plage veut dire minuit." };
  }

  const data: {
    caldavUrl: string;
    caldavUsername: string | null;
    defaultTransitionMinutes: number;
    workKeywords: string[];
    workWindowStart: string;
    workWindowEnd: string;
    socialWindowStart: string;
    socialWindowEnd: string;
    caldavAppPasswordEncrypted?: string;
  } = {
    caldavUrl: serverUrl,
    caldavUsername: username || null,
    defaultTransitionMinutes: transition,
    workKeywords: keywords,
    workWindowStart: clockField(workWindow.startMin),
    workWindowEnd: clockField(workWindow.endMin),
    socialWindowStart: clockField(socialWindow.startMin),
    socialWindowEnd: clockField(socialWindow.endMin),
  };
  if (password) {
    try {
      data.caldavAppPasswordEncrypted = encryptSecret(password);
    } catch {
      return { error: "La clé de chiffrement du serveur n'est pas prête." };
    }
  }
  await getPrisma().userConfig.update({ where: { id: user.id }, data });
  refreshAgenda();
  return { ok: true };
}

export async function lookupCalendars(
  _state: CalendarActionState | null,
  _formData: FormData,
): Promise<CalendarActionState> {
  void _state;
  void _formData;
  const user = await getCurrentUser();
  const row = await getPrisma().userConfig.findUnique({
    where: { id: user.id },
    select: { caldavUrl: true, caldavUsername: true, caldavAppPasswordEncrypted: true },
  });
  if (!row?.caldavUsername || !row.caldavAppPasswordEncrypted) {
    return { error: "Enregistrez d'abord l'identifiant et le mot de passe d'application." };
  }
  let password = "";
  try {
    password = decryptSecret(row.caldavAppPasswordEncrypted);
  } catch {
    return { error: "Le mot de passe enregistré n'a pas pu être relu." };
  }
  try {
    const client = await connectCalDav({
      serverUrl: row.caldavUrl || ICLOUD_CALDAV_SERVER,
      username: row.caldavUsername,
      password,
    });
    password = "";
    const calendars = await listCalendars(client);
    if (calendars.length === 0) return { error: "Aucun calendrier trouvé." };
    return { ok: true, calendars };
  } catch {
    password = "";
    return { error: "La connexion au calendrier a échoué." };
  }
}

export async function saveCalendarChoice(
  _state: CalendarActionState | null,
  formData: FormData,
): Promise<CalendarActionState> {
  const user = await getCurrentUser();
  const calendarUrl = parseCalendarUrl(String(formData.get("calendarUrl") ?? ""));
  if (!calendarUrl) return { error: "Ce calendrier n'est pas utilisable." };
  await getPrisma().userConfig.update({
    where: { id: user.id },
    data: { caldavCalendarUrl: calendarUrl },
  });
  refreshAgenda();
  return { ok: true };
}

export async function disconnectCalendar(
  _state: CalendarActionState | null,
  _formData: FormData,
): Promise<CalendarActionState> {
  void _state;
  void _formData;
  const user = await getCurrentUser();
  await getPrisma().userConfig.update({
    where: { id: user.id },
    data: {
      caldavUsername: null,
      caldavAppPasswordEncrypted: null,
      caldavCalendarUrl: null,
    },
  });
  refreshAgenda();
  return { ok: true };
}

export async function prepareTomorrow(
  _state: ActionState | null,
  _formData: FormData,
): Promise<ActionState> {
  void _state;
  void _formData;
  const user = await getCurrentUser();
  const outcome = await createTomorrowProposal(user.id, { replacePending: true });
  if (outcome.status === "created") {
    refreshAgenda();
    return { ok: true, message: outcome.message };
  }
  return { error: outcome.message };
}

export async function applyProposal(
  _state: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Cette proposition est introuvable." };
  const prisma = getPrisma();
  const [proposal, row] = await Promise.all([
    prisma.scheduleProposal.findFirst({ where: { id, userId: user.id } }),
    prisma.userConfig.findUnique({ where: { id: user.id } }),
  ]);
  if (!proposal || !row) return { error: "Cette proposition est introuvable." };
  if (proposal.status === "APPLIED") return { error: "Ce choix est déjà écrit." };
  if (proposal.status === "REJECTED") return { error: "Ce choix a été ignoré." };

  const events = readStoredEvents(proposal.proposedEvents);
  if (events.length === 0) {
    await prisma.scheduleProposal.updateMany({
      where: { id, userId: user.id, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "APPROVED" },
    });
    refreshAgenda();
    return { ok: true };
  }

  const link = calendarLink(row);
  if (link !== "ready" || !row.caldavCalendarUrl) {
    return {
      error:
        link === "partial"
          ? "Choisissez le calendrier dans les paramètres. Rien n'a été écrit."
          : "L'agenda Apple n'est pas relié. Rien n'a été écrit.",
    };
  }

  let password = "";
  try {
    password = decryptSecret(row.caldavAppPasswordEncrypted ?? "");
    const client = await connectCalDav({
      serverUrl: row.caldavUrl || ICLOUD_CALDAV_SERVER,
      username: row.caldavUsername ?? "",
      password,
    });
    password = "";
    const written = await writeStoredEvents({
      client,
      calendarUrl: row.caldavCalendarUrl,
      events,
      timeZone: row.timezone,
      proposalId: proposal.id,
    });
    if (!written.ok) return { error: written.error };
  } catch {
    password = "";
    return { error: "L'agenda n'a pas répondu. Rien n'a été écrit." };
  }

  await prisma.scheduleProposal.updateMany({
    where: { id, userId: user.id, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "APPLIED" },
  });
  refreshAgenda();
  return { ok: true };
}
