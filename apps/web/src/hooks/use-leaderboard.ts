import { useAuth } from "@clerk/tanstack-react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getLeaderboard, getLeaderboardProfile, updateLeaderboardProfile, type LeaderboardVisibility } from "@/lib/api/leaderboard";
import type { LearningLanguage } from "@/lib/languages";
import type { LeaderboardPeriod } from "@/lib/leaderboard";

// Keys live under ["auth", "dashboard", userId] so the invalidation that runs
// after every saved lesson or review answer also refreshes the leaderboard.
export function useLeaderboard(languageCode: LearningLanguage | undefined, period: LeaderboardPeriod) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  return useQuery({
    queryKey: ["auth", "dashboard", userId ?? "signed-out", "leaderboard", languageCode, period],
    queryFn: ({ signal }) => getLeaderboard(getToken, languageCode!, period, signal),
    enabled: isLoaded && Boolean(isSignedIn && userId && languageCode),
    staleTime: 30_000,
    retry: false,
  });
}

export function useLeaderboardProfile() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  return useQuery({
    queryKey: ["auth", "dashboard", userId ?? "signed-out", "leaderboard-profile"],
    queryFn: ({ signal }) => getLeaderboardProfile(getToken, signal),
    enabled: isLoaded && Boolean(isSignedIn && userId),
    staleTime: 60_000,
    retry: false,
  });
}

export function useSaveLeaderboardProfile() {
  const { getToken, userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { visibility: LeaderboardVisibility; public_name: string }) => updateLeaderboardProfile(getToken, body),
    onSuccess: (profile) => {
      queryClient.setQueryData(["auth", "dashboard", userId ?? "signed-out", "leaderboard-profile"], profile);
      void queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId ?? "signed-out", "leaderboard"] });
    },
  });
}
