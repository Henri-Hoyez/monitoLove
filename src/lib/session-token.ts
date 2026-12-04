import { SignJWT, jwtVerify } from "jose";
import { requiredEnv } from "@/lib/env";

export const SESSION_COOKIE = "monitolove_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export type SessionPayload = {
  userId: string;
};

function secretKey(): Uint8Array {
  const secret = requiredEnv("SESSION_SECRET");
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET doit contenir au moins 32 caractères.");
  }
  return new TextEncoder().encode(secret);
}

export async function encryptSession(userId: string): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function decryptSession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
    });
    if (typeof payload.userId !== "string" || payload.userId.length === 0) {
      return null;
    }
    return { userId: payload.userId };
  } catch {
    return null;
  }
}
