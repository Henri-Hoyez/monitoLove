import { readSession } from "@/lib/session";
import { pushConfigured } from "@/lib/push";

export async function GET() {
  const session = await readSession();
  if (!session) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  if (!pushConfigured() || !publicKey) {
    return Response.json({ error: "Les notifications ne sont pas prêtes sur ce serveur." }, { status: 503 });
  }
  return Response.json({ publicKey });
}
