import "server-only";
import { generateApiKey, hashApiKey, apiKeyMatches } from "@/lib/api-key";
import { getPrisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret";

export type ShortcutUser = { id: string; timezone: string };

export async function userFromShortcutKey(key: string): Promise<ShortcutUser | null> {
  const trimmed = key.trim();
  if (!trimmed) return null;
  const user = await getPrisma().userConfig.findUnique({
    where: { shortcutKeyHash: hashApiKey(trimmed) },
    select: { id: true, timezone: true, shortcutKeyHash: true },
  });
  if (!user?.shortcutKeyHash || !apiKeyMatches(trimmed, user.shortcutKeyHash)) return null;
  return { id: user.id, timezone: user.timezone };
}

export async function readShortcutKey(userId: string): Promise<string | null> {
  const row = await getPrisma().userConfig.findUnique({
    where: { id: userId },
    select: { shortcutKeyEncrypted: true },
  });
  if (!row?.shortcutKeyEncrypted) return null;
  return decryptSecret(row.shortcutKeyEncrypted);
}

export async function issueShortcutKey(userId: string): Promise<string> {
  const key = generateApiKey();
  await getPrisma().userConfig.update({
    where: { id: userId },
    data: {
      shortcutKeyHash: hashApiKey(key),
      shortcutKeyEncrypted: encryptSecret(key),
    },
  });
  return key;
}
