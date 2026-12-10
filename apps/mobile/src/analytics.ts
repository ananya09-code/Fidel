/**
 * Native stand-in for the web's PostHog module (`apps/web/src/lib/analytics.ts`).
 * The shared API clients call trackLearning; the web module needs `window`, `import.meta.env`
 * and posthog-js, none of which exist in React Native. The app does not send analytics yet.
 */
export function analyticsAllowed(_path: string) { return false; }
export function initializeAnalytics() { return Promise.resolve(undefined); }
export function syncAnalyticsIdentity(_userId: string | null) {}
export function trackPage(_path: string) {}
export function trackLearning(_event: string, _properties: Record<string, string | number | boolean>, _onceKey?: string) {}
