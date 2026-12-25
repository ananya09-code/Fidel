import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";

import { getNotificationInbox } from "@/lib/api/notifications";
import { parseSeen } from "@/lib/notification-inbox";

const SEEN_EVENT = "fidel:notifications-seen";
const seenKey = (userId: string) => `fidel:notifications-seen:${userId}`;

function readSeen(userId: string | null | undefined): string | null {
  if (!userId) return null;
  try {
    return window.localStorage.getItem(seenKey(userId));
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SEEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SEEN_EVENT, onChange);
  };
}

/** Reminders sent to this learner's browsers. */
export function useNotificationInbox() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  return useQuery({
    queryKey: ["auth", "notification-inbox", userId ?? "signed-out"],
    queryFn: ({ signal }) => getNotificationInbox(getToken, signal),
    enabled: isLoaded && Boolean(isSignedIn && userId),
    staleTime: 60_000,
    retry: false,
  });
}

/** Which reminders this learner has already seen in this browser. Only a reading marker, so it stays local. */
export function useSeenNotifications() {
  const { userId } = useAuth();
  const raw = useSyncExternalStore(subscribe, () => readSeen(userId), () => null);
  const seen = useMemo(() => parseSeen(raw), [raw]);
  const save = useCallback((keys: string[]) => {
    if (!userId) return;
    try {
      window.localStorage.setItem(seenKey(userId), JSON.stringify(keys));
    } catch {
      return; // Private browsing or full storage: the dot simply stays.
    }
    window.dispatchEvent(new Event(SEEN_EVENT));
  }, [userId]);
  return { seen, save };
}
