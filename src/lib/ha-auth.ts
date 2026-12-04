import "server-only";
import { apiKeyMatches } from "@/lib/api-key";
import { getPrisma } from "@/lib/prisma";

export async function userFromApiKey(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/.exec(header);
  if (!match) return null;
  const users = await getPrisma().userConfig.findMany({
    where: { apiKeyHash: { not: null } },
    select: { id: true, timezone: true, apiKeyHash: true },
  });
  for (const user of users) {
    if (user.apiKeyHash && apiKeyMatches(match[1], user.apiKeyHash)) {
      return { id: user.id, timezone: user.timezone };
    }
  }
  return null;
}
