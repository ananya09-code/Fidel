/** The native app does not send product analytics. Shared web API clients import this in place of the browser PostHog client. */
export function trackLearning(_event: string, _properties: Record<string, string | number | boolean>, _onceKey?: string) {}
