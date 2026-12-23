import type { QueryFunctionContext } from "@tanstack/react-query";

// Speculation and foreground practice share the same cache entry and in-flight request.
export function practiceOptions<T>(
  account: string | null | undefined, language: string, category: string | undefined,
  load: (signal: AbortSignal) => Promise<T>,
) {
  return {
    queryKey: ["practice-choices", account, language, category] as const,
    queryFn: ({ signal }: QueryFunctionContext) => load(signal),
    staleTime: 300_000,
    retry: false,
  };
}
