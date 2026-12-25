import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { useNotificationInbox, useSeenNotifications } from "@/hooks/use-notification-inbox";
import { isUnread } from "@/lib/notification-inbox";
import { t } from "@/i18n/translate";

/** The header bell: opens the notifications page, with a dot when a reminder has not been seen. */
export function NotificationBell() {
  const inbox = useNotificationInbox();
  const { seen } = useSeenNotifications();
  const now = new Date();
  const unread = inbox.data?.items.some((item) => isUnread(item, seen, now)) ?? false;
  return <Link to="/notifications" className="app-notification-trigger" aria-label={unread ? t("Notifications, new reminders") : t("Notifications")}>
    <Bell size={19} aria-hidden="true" />
    {unread && <span className="app-notification-dot" aria-hidden="true" />}
  </Link>;
}
