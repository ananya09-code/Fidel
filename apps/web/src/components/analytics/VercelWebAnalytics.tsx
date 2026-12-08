import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { analyticsAllowed } from "@/lib/analytics";

/** Same privacy rules as PostHog: skip auth/admin pages and drop query strings and fragments. */
export function vercelBeforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    if (!analyticsAllowed(url.pathname)) return null;
    return { ...event, url: url.origin + url.pathname };
  } catch {
    return null;
  }
}

/** Vercel Web Analytics. Web only: keep this out of `src/lib`, which the mobile app shares. */
export function VercelWebAnalytics() {
  return <Analytics beforeSend={vercelBeforeSend} />;
}
