import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";

import { getSentenceExercises, sentenceQueryKey } from "@/lib/api/sentences";

/** The learner's sentence catalogue for one language, with lock and completion state. */
export function useSentences(languageCode: string | undefined) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  return useQuery({
    queryKey: sentenceQueryKey(userId, languageCode ?? "om"),
    queryFn: ({ signal }) => getSentenceExercises(getToken, languageCode!, signal),
    enabled: isLoaded && Boolean(isSignedIn && userId && languageCode),
    staleTime: 60 * 1000,
    retry: false,
  });
}
