import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Check, Flame, Library } from "lucide-react";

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

const icons: Record<NoticeKind, typeof BookOpen> = { goal: BookOpen, streak: Flame, quiz: Library, done: Check };

function NoticeRow({ notice }: { notice: Notice }) {
  const Icon = icons[notice.kind];
  const content = <>
    <span className="notice-icon" data-kind={notice.kind}><Icon size={18} aria-hidden="true" /></span>
    <span className="notice-text">
      <strong>{notice.unread && <span className="sr-only">New. </span>}{notice.title}{notice.unread && <span className="notice-dot" aria-hidden="true" />}</strong>
      <span>{notice.body}</span>
    </span>
    {notice.action && <span className="notice-action">{notice.action}<ArrowRight size={15} aria-hidden="true" /></span>}
    {notice.when !== "Today" && <time dateTime={notice.date}>{notice.when}</time>}
  </>;
  return <li data-unread={notice.unread || undefined}>
    {notice.kind === "quiz"
      ? <Link to="/review" search={{ start: false }} className="notice-row">{content}</Link>
      : <Link to="/Learn" className="notice-row">{content}</Link>}
  </li>;
}

function NoticeSection({ title, notices }: { title: string; notices: Notice[] }) {
  const id = `notices-${title.toLowerCase()}`;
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
    <div className="settings-section-title"><h2 id="notices-reminders">Reminders</h2></div>
    <div className="settings-panel">
      <div className="settings-row">
        <span>{on ? `Daily reminder at ${prefs.reminder_time}` : "Reminders are off"}<span>{on ? "At most one a day, only when it helps." : "Choose which reminders you want in Settings."}</span></span>
        <Link to="/settings" className="app-secondary">{on ? "Change" : "Turn on"}</Link>
      </div>
      {on && device.checked && !device.enabled && <div className="settings-row">
        <span>Notifications are off in this browser<span>{!device.available
          ? "Push needs a supported browser. On iPhone, open Fidel from your Home Screen."
          : !device.configured ? "They are unavailable right now. Please try again later."
            : "Turn them on to get your daily reminder here."}</span></span>
        {device.available && device.configured && <button type="button" className="app-primary" disabled={device.busy} onClick={() => void device.toggle()}>{device.busy ? "Turning on…" : "Turn on"}</button>}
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
      <div><h1>Notifications</h1><p>Your recent reminders, all in one place.</p></div>
      {[...today, ...earlier].some((notice) => notice.unread) && <button type="button" className="app-text-link notices-read" onClick={() => setSeenAtOpen(items.map(noticeKey))}><Check size={16} aria-hidden="true" />Mark all read</button>}
    </header>
    {today.length > 0 && <NoticeSection title="Today" notices={today} />}
    {earlier.length > 0 && <NoticeSection title="Earlier" notices={earlier} />}
    {!today.length && !earlier.length && <div className="notices-empty">
      <PageState kind="empty" title="No reminders yet" description={prefs && remindersOn(prefs)
        ? `Fidel checks in once a day at ${prefs.reminder_time} if you still have words to learn. Your reminders will show up here.`
        : "Turn on a reminder and Fidel will check in once a day."} />
    </div>}
    {prefs && <ReminderSection prefs={prefs} />}
  </>;
}

export default function NotificationsOverview() {
  const inbox = useNotificationInbox();
  if (inbox.data) return <div className="fidel-notifications"><NoticeFeed items={inbox.data.items} /></div>;
  return <div className="fidel-notifications">
    <header className="app-page-title"><h1>Notifications</h1></header>
    {inbox.isError
      ? <PageState kind="error" title="Couldn’t load your notifications" description={inbox.error.message} actionLabel="Try again" onAction={() => void inbox.refetch()} />
      : <PageState kind="loading" title="Loading your notifications" />}
  </div>;
}
