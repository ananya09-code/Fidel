import { useAuth } from "@clerk/tanstack-react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getPreferences,
  updatePreferences,
  userPreferencesSchema,
  type UserPreferencesUpdate,
} from "@/lib/api/preferences";
import { readSavedPreferences, savePreferences } from "@/lib/saved-preferences";

export const preferencesQueryKeys = {
  byUser: (userId: string | null | undefined) =>
    ["auth", "preferences", userId ?? "signed-out"] as const,
};

export function usePreferences() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();

  return useQuery({
    queryKey: preferencesQueryKeys.byUser(userId),
    queryFn: async ({ signal }) => {
      const preferences = await getPreferences(getToken, signal);
      savePreferences(userId, preferences);
      return preferences;
    },
    // Open with this browser's last copy, marked as out of date so it is always refetched.
    initialData: () => readSavedPreferences(userId, (value) => userPreferencesSchema.safeParse(value)),
    initialDataUpdatedAt: 0,
    enabled: isLoaded && Boolean(isSignedIn && userId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

/** False while the settings on screen are this browser's saved copy, not yet the account's. */
export function isCurrent(preferences: { dataUpdatedAt: number }) {
  return preferences.dataUpdatedAt > 0;
}

export function useUpdatePreferences() {
  const { getToken, userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (update: UserPreferencesUpdate) => {
      return updatePreferences(getToken, update);
    },
    onSuccess: (preferences) => {
      savePreferences(userId, preferences);
      queryClient.setQueryData(
        preferencesQueryKeys.byUser(userId),
        preferences,
      );
      void queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "learning-progress", userId] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "reviews", userId] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "spaced-reviews", userId] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "vocabulary-state", userId] });
    },
  });
}
