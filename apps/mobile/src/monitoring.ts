import type { ComponentType } from "react";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

/**
 * Crash reporting. Reports go to Sentry only from release builds that have
 * EXPO_PUBLIC_SENTRY_DSN set; development and Expo Go send nothing.
 * No email, name, IP address or screen recording is sent.
 */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();

export const monitoringEnabled = Boolean(dsn) && !__DEV__;

export function startMonitoring() {
  if (!monitoringEnabled) return;
  Sentry.init({
    dsn,
    environment: Updates.channel || "development",
    sendDefaultPii: false,
    tracesSampleRate: 0,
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
