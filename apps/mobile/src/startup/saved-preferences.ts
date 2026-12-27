import * as SecureStore from "expo-secure-store";

// The learner's last settings, kept on the phone so the next launch can open Home while
// the current ones are still on their way. The account stays the only source of truth:
// App always refetches, and nothing here is ever sent back to the API.
const key = "fidel.preferences";

type Saved = { onboarding_completed: boolean };

export function readSavedPreferences<T extends Saved>(
  userId: string | null | undefined,
  parse: (value: unknown) => { success: true; data: T } | { success: false },
): T | undefined {
  if (!userId) return undefined;
  try {
    const saved = JSON.parse(SecureStore.getItem(key) ?? "null");
    if (saved?.userId !== userId) return undefined;
    const result = parse(saved.preferences);
    // Setup must never be skipped or repeated because of an old copy.
    return result.success && result.data.onboarding_completed ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function rememberPreferences(userId: string | null | undefined, preferences: Saved) {
  if (!userId) return;
  if (!preferences.onboarding_completed) return forgetPreferences();
  void SecureStore.setItemAsync(key, JSON.stringify({ userId, preferences })).catch(() => undefined);
}

export function forgetPreferences() {
  void SecureStore.deleteItemAsync(key).catch(() => undefined);
}
