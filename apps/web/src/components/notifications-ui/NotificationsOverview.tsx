import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, Check, CircleCheck, GalleryVerticalEnd, Target } from "lucide-react";

import { PageState } from "@/components/common-ui/PageState";
import { useDashboard } from "@/hooks/use-dashboard";
import { useNotificationInbox, useSeenNotifications } from "@/hooks/use-notification-inbox";
import { usePreferences } from "@/hooks/use-preferences";
import { usePushDevice } from "@/hooks/use-push-device";
import type { NotificationInboxItem } from "@/lib/api/notifications";
import type { UserPreferences } from "@/lib/api/preferences";
import { buildNotices, noticeKey, type Notice, type NoticeKind } from "@/lib/notification-inbox";
import "@/components/common-ui/app-ui.css";
import "./notifications.css";
import { errorText, t } from "@/i18n/translate";

const icons: Record<NoticeKind, typeof Target> = { goal: Target, streak: CalendarCheck, quiz: GalleryVerticalEnd, done: CircleCheck };

function NoticeRow({ notice }: { notice: Notice }) {
  const Icon = icons[notice.kind];
  const content = <>
    <Icon className="notice-icon" size={21} aria-hidden="true" />
    <span className="notice-text">
      <strong>{notice.unread && <span className="sr-only">{t("New.")} </span>}{notice.title}{notice.unread && <span className="notice-dot" aria-hidden="true" />}</strong>
    </span>
    {notice.action && <span className="notice-action">{notice.action}<ArrowRight size={15} aria-hidden="true" /></span>}
    {notice.when !== t("Today") && <time dateTime={notice.date}>{notice.when}</time>}
  </>;
  return <li data-unread={notice.unread || undefined}>
    {notice.kind === "quiz"
      ? <Link to="/review" search={{ start: false }} className="notice-row">{content}</Link>
      : <Link to="/Learn" className="notice-row">{content}</Link>}
  </li>;
}

function NoticeSection({ id, title, notices }: { id: string; title: string; notices: Notice[] }) {
  return <section className="settings-section" aria-labelledby={id}>
    <div className="settings-section-title"><h2 id={id}>{title}</h2></div>
    <ul className="notice-list">{notices.map((notice) => <NoticeRow key={notice.key} notice={notice} />)}</ul>
  </section>;
}

type Reminders = Pick<UserPreferences, "reminders_enabled" | "quiz_notifications_enabled" | "streak_notifications_enabled" | "reminder_time">;
const remindersOn = (prefs: Reminders) => prefs.reminders_enabled || prefs.quiz_notifications_enabled || prefs.streak_notifications_enabled;

function ReminderSection({ prefs }: { prefs: Reminders }) {
  const device = usePushDevice();
  const on = remindersOn(prefs);
  return <section className="settings-section" aria-labelledby="notices-reminders">
    <div className="settings-section-title"><h2 id="notices-reminders">{t("Reminders")}</h2></div>
    <div className="settings-panel">
      <div className="settings-row">
        <span>{on ? t("Daily reminder at {reminderTime}", { reminderTime: prefs.reminder_time }) : t("Reminders are off")}</span>
        <Link to="/settings" className="app-secondary">{on ? t("Change") : t("Turn on")}</Link>
      </div>
      {on && device.checked && !device.enabled && <div className="settings-row">
        <span>{t("Notifications are off in this browser")}{!(device.available && device.configured) && <span>{!device.available
          ? t("Push needs a supported browser. On iPhone, open Fidel from your Home Screen.")
          : t("They are unavailable right now. Please try again later.")}</span>}</span>
        {device.available && device.configured && <button type="button" className="app-primary" disabled={device.busy} onClick={() => void device.toggle()}>{device.busy ? t("Turning on…") : t("Turn on")}</button>}
      </div>}
      {device.error && <p className="app-error" role="alert">{device.error}</p>}
    </div>
  </section>;
}

function NoticeFeed({ items }: { items: NotificationInboxItem[] }) {
  const dashboard = useDashboard();
  const preferences = usePreferences();
  const { seen, save } = useSeenNotifications();
  // Remember what was new when the page opened, then clear the bell straight away.
  const [seenAtOpen, setSeenAtOpen] = useState(seen);
  useEffect(() => { save(items.map(noticeKey)); }, [items, save]);

  const goalMetToday = Boolean(dashboard.data && dashboard.data.words_learned_today >= dashboard.data.daily_word_goal);
  const { today, earlier } = buildNotices({ items, seen: seenAtOpen, goalMetToday, now: new Date() });
  const prefs = preferences.data;

  return <>
    <header className="app-page-title notices-title">
      <h1>{t("Notifications")}</h1>
      {[...today, ...earlier].some((notice) => notice.unread) && <button type="button" className="app-text-link notices-read" onClick={() => setSeenAtOpen(items.map(noticeKey))}><Check size={16} aria-hidden="true" />{t("Mark all read")}</button>}
    </header>
    {today.length > 0 && <NoticeSection id="notices-today" title={t("Today")} notices={today} />}
    {earlier.length > 0 && <NoticeSection id="notices-earlier" title={t("Earlier")} notices={earlier} />}
    {!today.length && !earlier.length && <div className="notices-empty">
      <PageState kind="empty" title={t("No reminders yet")} description={prefs && remindersOn(prefs)
        ? t("Fidel checks in once a day at {reminderTime} if you still have words to learn. Your reminders will show up here.", { reminderTime: prefs.reminder_time })
        : t("Turn on a reminder and Fidel will check in once a day.")} />
    </div>}
    {prefs && <ReminderSection prefs={prefs} />}
  </>;
}

export default function NotificationsOverview() {
  const inbox = useNotificationInbox();
  if (inbox.data) return <div className="fidel-notifications"><NoticeFeed items={inbox.data.items} /></div>;
  return <div className="fidel-notifications">
    <header className="app-page-title"><h1>{t("Notifications")}</h1></header>
    {inbox.isError
      ? <PageState kind="error" title={t("Couldn’t load your notifications")} description={errorText(inbox.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void inbox.refetch()} />
      : <PageState kind="loading" title={t("Loading your notifications")} />}
  </div>;
}
