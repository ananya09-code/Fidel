// The last settings this browser loaded for a learner. They let the app shell open while
// the current settings are still on their way. The account stays the only source of truth:
// callers always refetch, and nothing here is ever sent back to the API.
const storageKey = "fidel.preferences";

type Saved = { onboarding_completed: boolean };

export function readSavedPreferences<T extends Saved>(
  userId: string | null | undefined,
  parse: (value: unknown) => { success: true; data: T } | { success: false },
): T | undefined {
  if (!userId) return undefined;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (saved?.userId !== userId) return undefined;
    const result = parse(saved.preferences);
    // Setup must never be skipped or repeated because of an old copy.
    return result.success && result.data.onboarding_completed ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function savePreferences(userId: string | null | undefined, preferences: Saved) {
  if (!userId) return;
  try {
    if (preferences.onboarding_completed) localStorage.setItem(storageKey, JSON.stringify({ userId, preferences }));
    else localStorage.removeItem(storageKey);
  } catch { /* Device storage is optional. */ }
}

export function forgetSavedPreferences() {
  try { localStorage.removeItem(storageKey); } catch { /* Device storage is optional. */ }
}
