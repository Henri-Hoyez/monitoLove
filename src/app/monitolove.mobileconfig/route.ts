import { readFile } from "node:fs/promises";
import { connection } from "next/server";

export async function GET() {
  await connection();
  const path = process.env.MONITOLOVE_IOS_PROFILE ?? "/certs/monitolove.mobileconfig";
  try {
    const body = await readFile(path);
    return new Response(body, {
      headers: {
        "content-type": "application/x-apple-aspen-config",
        "content-disposition": 'attachment; filename="monitolove.mobileconfig"',
        "cache-control": "no-store",
      },
    });
  } catch {
    return new Response("Le certificat n'est pas prêt.", { status: 404 });
  }
}
