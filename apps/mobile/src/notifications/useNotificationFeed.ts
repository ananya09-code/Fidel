import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { getNotificationInbox } from "@/lib/api/notifications";
import type { ApiToken } from "../api";
import { hasUnread, type ReminderRecord } from "./notificationFeed";
import { loadLastSeen, loadReminderHistory, onHistoryChange, remindersSupported } from "./reminders";

/** This phone's reminder history, the web inbox, and when the page was last opened, kept fresh. */
export function useNotificationFeed(token: ApiToken | undefined, userId: string | null | undefined) {
  const [history, setHistory] = useState<ReminderRecord[]>([]);
  const [lastSeen, setLastSeen] = useState<number>();
  const load = useCallback(() => {
    if (!userId) return;
    void Promise.all([remindersSupported ? loadReminderHistory(userId) : Promise.resolve([]), loadLastSeen(userId)])
      .then(([records, seen]) => { setHistory(records); setLastSeen(seen); }).catch(() => undefined);
  }, [userId]);
  useEffect(() => {
    load();
    const off = onHistoryChange(load);
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") load(); });
    return () => { off(); sub.remove(); };
  }, [load]);
  const web = useQuery({
    queryKey: ["notification-inbox"], enabled: !!userId && !!token, staleTime: 5 * 60_000, retry: false,
    queryFn: ({ signal }) => getNotificationInbox(token!, signal),
  });
  const webItems = web.data?.items ?? [];
  return {
    history, web: webItems, lastSeen, loaded: lastSeen !== undefined,
    unread: lastSeen !== undefined && hasUnread(history, webItems, lastSeen, new Date()),
  };
}
