export const PHONE_HTTPS_PORT = "3443";

export type NotificationContext = {
  secure: boolean;
  ios: boolean;
  standalone: boolean;
  pushApi: boolean;
};

export type NotificationAccess =
  | { kind: "ready" }
  | { kind: "home-screen"; httpsUrl: string }
  | { kind: "https"; httpsUrl: string; profileUrl: string }
  | { kind: "home-and-https"; httpsUrl: string; profileUrl: string }
  | { kind: "unsupported" };

export function phoneAddresses(pageUrl: string): { httpsUrl: string; profileUrl: string } {
  const current = new URL(pageUrl);
  const https = new URL(current.origin);
  https.protocol = "https:";
  https.port = PHONE_HTTPS_PORT;
  const profile = new URL(current.href);
  profile.hash = "";
  profile.search = "";
  profile.pathname = "/monitolove.mobileconfig";
  return { httpsUrl: https.origin, profileUrl: profile.toString() };
}

export function notificationAccess(context: NotificationContext, pageUrl: string): NotificationAccess {
  const addresses = phoneAddresses(pageUrl);
  if (context.secure && context.pushApi && (!context.ios || context.standalone)) return { kind: "ready" };
  if (context.ios && !context.standalone && !context.secure) {
    return { kind: "home-and-https", ...addresses };
  }
  if (context.ios && !context.standalone) return { kind: "home-screen", httpsUrl: addresses.httpsUrl };
  if (!context.secure) return { kind: "https", ...addresses };
  return { kind: "unsupported" };
}
