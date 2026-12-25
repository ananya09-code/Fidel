import type { ReviewOverview, SpacedReviewOverview } from "@/lib/api/reviews";
import { t } from "../i18n/translate.ts";

export function reviewAction({ active_session, queue }: Pick<ReviewOverview, "active_session" | "queue">) {
  if (active_session) return t("Continue review");
  return queue.length ? t("Start review") : t("Explore lessons");
}

export function quizAvailability(data?: SpacedReviewOverview) {
  const active = data?.active_session;
  const due = data?.due_count ?? 0;
  const enoughWords = (data?.scheduled_count ?? 0) >= 2;
  return {
    canStart: Boolean(active || (due > 0 && enoughWords)),
    count: active ? Math.max(0, active.total_count - active.answers.length) : Math.min(10, due),
    enoughWords,
  };
}
