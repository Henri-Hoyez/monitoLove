import { getPrisma } from "@/lib/prisma";
import { sendUserPush } from "@/lib/push";
import { parsePushSubscription } from "@/lib/push-subscription";
import { readSession } from "@/lib/session";

async function userId(): Promise<string | null> {
  const session = await readSession();
  return session?.userId ?? null;
}

export async function POST(request: Request) {
  const id = await userId();
  if (!id) return Response.json({ error: "Connexion requise." }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Cet abonnement est illisible." }, { status: 400 });
  }
  const subscription = parsePushSubscription(body);
  if (!subscription) return Response.json({ error: "Cet abonnement est illisible." }, { status: 400 });

  await getPrisma().pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    create: { userId: id, ...subscription },
    update: { userId: id, p256dh: subscription.p256dh, auth: subscription.auth },
  });
  const delivery = await sendUserPush(id, {
    title: "MonitoLove",
    body: "Les notifications sont activées.",
    url: "/parametres",
    tag: "monitolove-ready",
  });
  return Response.json({ ok: true, delivered: delivery === "sent" });
}

export async function DELETE(request: Request) {
  const id = await userId();
  if (!id) return Response.json({ error: "Connexion requise." }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Cet abonnement est illisible." }, { status: 400 });
  }
  const subscription = parsePushSubscription(body);
  if (!subscription) return Response.json({ error: "Cet abonnement est illisible." }, { status: 400 });
  await getPrisma().pushSubscription.deleteMany({
    where: { endpoint: subscription.endpoint, userId: id },
  });
  return Response.json({ ok: true });
}
