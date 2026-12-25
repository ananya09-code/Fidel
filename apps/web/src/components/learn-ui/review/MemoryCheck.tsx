import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";
import { usePreferences } from "@/hooks/use-preferences";
import { getSpacedReviews } from "@/lib/api/reviews";
import { MemoryCheckView } from "./MemoryCheckView";
import { errorText } from "@/i18n/translate";

export function MemoryCheck() {
  const { getToken, userId, isLoaded, isSignedIn } = useAuth();
  const preferences = usePreferences();
  const language = preferences.data?.learning_language ?? "om";
  const query = useQuery({
    queryKey: ["auth", "spaced-reviews", userId, language],
    queryFn: async ({ signal }) => {
      return getSpacedReviews(getToken, language, signal);
    },
    enabled: isLoaded && Boolean(isSignedIn && userId) && preferences.isSuccess,
    staleTime: 30_000, refetchInterval: 60_000, retry: false,
  });
  return <MemoryCheckView data={query.data} loading={query.isPending && !preferences.isError} error={preferences.error || query.error ? errorText(preferences.error ?? query.error, "Please try again.") : undefined} onRetry={() => { void preferences.refetch(); void query.refetch(); }} />;
}
