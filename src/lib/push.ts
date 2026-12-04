import "server-only";

import { sendNotification, setVapidDetails } from "web-push";
import { getPrisma } from "@/lib/prisma";
import { safePushPath } from "@/lib/push-subscription";

export type PushNote = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

function vapidReady(): boolean {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return false;
  if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) return false;
  try {
    setVapidDetails(subject, publicKey, privateKey);
    return true;
  } catch {
    return false;
  }
}

export function pushConfigured(): boolean {
  return vapidReady();
}

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max) : clean;
}

export async function sendUserPush(userId: string, note: PushNote): Promise<"sent" | "skipped" | "failed"> {
  try {
    if (!vapidReady()) return "skipped";
    const rows = await getPrisma().pushSubscription.findMany({
      where: { userId },
      select: { endpoint: true, p256dh: true, auth: true },
    });
    if (rows.length === 0) return "skipped";
    const payload = JSON.stringify({
      title: clip(note.title, 80) || "MonitoLove",
      body: clip(note.body, 180),
      url: safePushPath(note.url),
      tag: clip(note.tag, 40) || "monitolove",
    });
    let sent = 0;
    for (const row of rows) {
      try {
        await sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          payload,
        );
        sent += 1;
      } catch (error) {
        const status =
          error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 0;
        if (status === 404 || status === 410) {
          await getPrisma().pushSubscription.deleteMany({ where: { endpoint: row.endpoint, userId } });
        }
      }
    }
    return sent > 0 ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
