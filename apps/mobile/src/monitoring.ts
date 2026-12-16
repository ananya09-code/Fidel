import type { ComponentType } from "react";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

/**
 * Crash reporting. Reports go to Sentry (project fidel-mobile) only from
 * release builds; development and Expo Go send nothing. EXPO_PUBLIC_SENTRY_DSN
 * overrides the built-in DSN, and setting it to "off" turns reports off.
 * No email, name, IP address or screen recording is sent.
 */
// A DSN only lets an app send events, so it is safe to ship in the app.
const defaultDsn =
  "https://fc119b1c49193b5d9653e4e9462209ea@o4512611450093568.ingest.de.sentry.io/4512611626516560";
const configuredDsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
const dsn = configuredDsn === "off" ? undefined : configuredDsn || defaultDsn;

export const monitoringEnabled = Boolean(dsn) && !__DEV__;

export function startMonitoring() {
  if (!monitoringEnabled) return;
  Sentry.init({
    dsn,
    environment: Updates.channel || "development",
    sendDefaultPii: false,
    // One in ten sessions sends timings for app start and screen loads.
    tracesSampleRate: 0.1,
    enableLogs: true,
    attachScreenshot: false,
    attachViewHierarchy: false,
  });
  // Tells which over-the-air update a crash came from.
  if (Updates.updateId) Sentry.setTag("update_id", Updates.updateId);
  Sentry.setTag("update_source", Updates.isEmbeddedLaunch ? "built-in" : "over-the-air");
}

export function reportError(error: unknown, context?: string) {
  if (!monitoringEnabled) return;
  Sentry.captureException(error, context ? { tags: { context } } : undefined);
}

export function wrapRoot(component: ComponentType) {
  return monitoringEnabled ? Sentry.wrap(component as ComponentType<Record<string, unknown>>) as ComponentType : component;
}
