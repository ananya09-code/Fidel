import { PageState } from "@/components/common-ui/PageState";
import { StudyActivityCalendar } from "@/components/profile-ui/StudyActivityCalendar";
import { useStudyActivity } from "@/hooks/use-dashboard";
import { errorText, t } from "@/i18n/translate";

export function StudyActivitySection() {
  const activity = useStudyActivity();
  if (activity.isPending) return <PageState compact kind="loading" title={t("Loading study activity")} />;
  if (activity.isError) return (
    <PageState compact kind="error" title={t("Couldn't load study activity")}
      description={errorText(activity.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void activity.refetch()} />
  );
  return <StudyActivityCalendar key={`${activity.data.start_date}-${activity.data.timezone}`} activity={activity.data} />;
}
