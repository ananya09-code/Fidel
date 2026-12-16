export const startupTimeoutMs = 18_000;
export const startupSlowMs = 4_000;

class StartupTimeout extends Error {}

export type StartupIssue = "offline" | "connection" | "timeout" | "session-expired" | "error";

export function isOffline(network: { isConnected?: boolean; isInternetReachable?: boolean }) {
  return network.isConnected === false || network.isInternetReachable === false;
}

export function startupIssue(error: unknown, offline = false): StartupIssue {
  if (offline) return "offline";
  if (error instanceof StartupTimeout) return "timeout";
  if (error instanceof Error && "status" in error && error.status === 401) return "session-expired";
  if (error instanceof TypeError || (error instanceof Error && "code" in error && error.code === "network_error")) return "connection";
  return "error";
}

export async function startupRequest<T>(signal: AbortSignal, fetchData: (signal: AbortSignal) => Promise<T>, timeoutMs = startupTimeoutMs) {
  if (signal.aborted) throw signal.reason ?? new Error("Startup request cancelled.");
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | undefined;
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => {
      reject(signal.reason ?? new Error("Startup request cancelled."));
      controller.abort();
    };
    signal.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(() => {
      reject(new StartupTimeout("Startup request timed out."));
      controller.abort();
    }, timeoutMs);
  });
  try {
    return await Promise.race([interrupted, fetchData(controller.signal)]);
  } finally {
    clearTimeout(timer);
    if (cancel) signal.removeEventListener("abort", cancel);
  }
}
