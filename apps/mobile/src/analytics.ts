/**
 * Native counterpart of the web's PostHog module (`apps/web/src/lib/analytics.ts`), with the same API
 * so the shared API clients' `trackLearning` calls work in the app too.
 *
 * Sends only: app lifecycle events (opened, installed, updated, backgrounded) for active-user counts,
 * screen names, and the learning events the API clients send. No session replay, no autocapture,
 * no names or emails. It stays off when no project token is configured and in development builds.
 */
import PostHog from "posthog-react-native";

const token = process.env.EXPO_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

let client: PostHog | undefined;
let identity: string | null = null;
const sent = new Set<string>();

export function analyticsAllowed(_path: string) {
  return Boolean(token) && !__DEV__;
}

export function initializeAnalytics(): Promise<PostHog | undefined> {
  if (!analyticsAllowed("")) return Promise.resolve(undefined);
  try {
    client ??= new PostHog(token as string, {
      host,
      captureAppLifecycleEvents: true,
      enableSessionReplay: false,
      personProfiles: "identified_only",
    });
  } catch {
    client = undefined; // Usage analytics must never stop the app from starting.
  }
  return Promise.resolve(client);
}

export function syncAnalyticsIdentity(userId: string | null) {
  try {
    if (!client || identity === userId) return;
    if (identity) { client.reset(); sent.clear(); }
    identity = userId;
    if (userId) client.identify(userId);
  } catch { /* Optional telemetry must not affect learning. */ }
}

export function trackPage(path: string) {
  try { if (client) void client.screen(path); } catch { /* ignore */ }
}

/** Only explicit, nonpersonal properties belong here. Analytics never blocks a save. */
export function trackLearning(event: string, properties: Record<string, string | number | boolean>, onceKey?: string) {
  try {
    if (!client || !identity) return;
    const key = onceKey && identity + ":" + event + ":" + onceKey;
    if (key && sent.has(key)) return;
    client.capture(event, properties);
    if (key) sent.add(key);
  } catch { /* Optional telemetry must not affect learning. */ }
}

/** A nonpersonal event that doesn't need a signed-in learner. */
export function trackEvent(event: string, properties: Record<string, string | number | boolean>) {
  try { client?.capture(event, properties); } catch { /* ignore */ }
}
