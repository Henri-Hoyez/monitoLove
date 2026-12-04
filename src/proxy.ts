import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, decryptSession } from "@/lib/session-token";

function isPublic(pathname: string): boolean {
  if (pathname === "/login") return true;
  if (pathname === "/api/health") return true;
  if (pathname.startsWith("/api/v1/ha/")) return true;
  if (pathname === "/manifest.json") return true;
  if (pathname === "/sw.js") return true;
  if (pathname === "/api/cron") return true;
  if (pathname === "/favicon.ico") return true;
  if (pathname === "/monitolove.mobileconfig") return true;
  if (pathname.startsWith("/icons/")) return true;
  if (pathname.startsWith("/raccourci/")) return true;
  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await decryptSession(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  const publicPath = isPublic(pathname);

  if (!session && !publicPath) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:png|ico|svg|jpg|jpeg|webp)$).*)",
  ],
};
