import { createFileRoute } from "@tanstack/react-router";
import NotificationsOverview from "@/components/notifications-ui/NotificationsOverview";

export const Route = createFileRoute("/_app/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  return (
    <div className="w-full min-w-0">
      <NotificationsOverview />
    </div>
  );
}
