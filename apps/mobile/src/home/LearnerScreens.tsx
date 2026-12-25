import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pressable, View } from "react-native";
import { getDashboard, type DashboardSummary } from "@/lib/api/dashboard";
import { getLearningPath, getProgress } from "@/lib/api/learning";
import { homeNextLesson } from "@/lib/lesson-path";
import { getQuests } from "@/lib/api/quests";
import { getSpacedReviews } from "@/lib/api/reviews";
import { getDailyWord } from "@/lib/api/words";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { studyWeek } from "@/lib/weekly-streak";
import { HomeCelebration } from "./StreakCelebration";
import type { ApiToken } from "../api";
import { Character } from "../shared/Character";
import { HomeScreen } from "./HomeScreen";
import { LearnScreen } from "../lesson/LearnScreen";
import { startupIssue, startupRequest } from "../startup/startup-state";
import { Button, Card, Copy, grow, Heading, Icon, Label, Loading, PageHeading, Press, Problem, Progress, row, Title, usePalette } from "../ui";
import { studyDayLabel } from "../i18n/labels";
import { t, tn } from "../i18n/translate";

export type Course = { token: ApiToken; language: LearningLanguage };
export const topicName = (category: string) => category.replace(/[_-]/g, " ").replace(/^./, (first) => first.toUpperCase());

export function WordGoal({ data }: { data: DashboardSummary }) {
  const remaining = Math.max(0, data.daily_word_goal - data.words_learned_today);
  return <View style={{ gap: 6 }}>
    <Heading>{t("Today’s word goal")}</Heading>
    <Label size={30} strong style={{ fontVariant: ["tabular-nums"] }}>
      {data.words_learned_today} <Label size={14} muted>{t("/ {goal} words", { goal: data.daily_word_goal })}</Label>
    </Label>
    <Progress value={data.words_learned_today} total={data.daily_word_goal} label={t("Today’s word goal")} />
    <Label size={13} muted>{remaining ? tn(remaining, "{count} more word to reach your goal.", "{count} more words to reach your goal.") : t("Today’s goal reached. Nicely done.")}</Label>
  </View>;
}

export function Streak({ data, onProfile }: { data: DashboardSummary; onProfile: () => void }) {
  const color = usePalette();
  const week = studyWeek(data.weekly_activity);
  return <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 14, gap: 9 }}>
    <View style={row}>
      <View style={grow}><Heading>{t("Study streak")}</Heading></View>
      <Button kind="quiet" title={t("Activity")} icon="arrow" onPress={onProfile} style={{ paddingHorizontal: 0 }} />
    </View>
    <Label size={24} strong>{data.streak_days} <Label muted size={14}>{tn(data.streak_days, "day", "days")}</Label></Label>
    {week.length > 0 && <View style={[row, { justifyContent: "space-between", gap: 4 }]}>
      {week.map((day) => <View key={day.date} accessible accessibilityLabel={studyDayLabel(day)}
        style={{ flex: 1, alignItems: "center", gap: 7 }}>
        <Label size={11} muted strong={day.isToday}>{t(day.label)}</Label>
        <View style={{ width: 14, height: 14, marginVertical: 4, borderRadius: 2, borderWidth: day.isToday ? 2 : 1,
          opacity: day.state === "upcoming" ? 0.55 : 1, transform: [{ rotate: "45deg" }],
          borderColor: day.isToday ? color.gold : day.state === "studied" ? color.ink : color.line,
          backgroundColor: day.state === "studied" ? (day.isToday ? color.gold : color.ink) : color.tint }} />
      </View>)}
    </View>}
  </View>;
}

export function Home({ token, language, name, offline, openLesson, goLearn, goReview, goProfile, goQuest, celebrationUserId }: Course & {
  celebrationUserId?: string;
  name?: string;
  offline: boolean;
  openLesson: (id: string) => void; goLearn: () => void; goReview: () => void; goProfile: () => void; goQuest: () => void;
}) {
  const dashboard = useQuery({
    queryKey: ["dashboard", language], enabled: !offline,
    queryFn: ({ signal }) => startupRequest(signal, (requestSignal) => getDashboard(token, language, requestSignal)),
  });
  const quiz = useQuery({ queryKey: ["spaced", language], queryFn: ({ signal }) => getSpacedReviews(token, language, signal) });
  const quests = useQuery({ queryKey: ["quests", language], queryFn: ({ signal }) => getQuests(token, language, signal) });
  const word = useQuery({
    queryKey: ["daily-word", language], staleTime: 60 * 60_000,
    queryFn: ({ signal }) => getDailyWord(language, signal),
  });
  const path = useQuery({ queryKey: ["path", language], enabled: !offline, queryFn: ({ signal }) => getLearningPath(language, signal) });
  const progress = useQuery({ queryKey: ["progress", language], enabled: !offline, queryFn: ({ signal }) => getProgress(token, language, signal) });
  if (!dashboard.data) {
    if (!offline && (dashboard.isPending || dashboard.isFetching)) return <HomeLoading />;
    const issue = startupIssue(dashboard.error, offline);
    const title = issue === "offline" ? t("You’re offline") : t("Your day couldn’t load");
    const detail = issue === "offline" ? t("Reconnect to see today’s goal and lessons.")
      : issue === "connection" ? t("Check your connection and try again.")
        : t("Try again to load your goal and next lesson.");
    return <Card><PageHeading title={title} detail={detail} />
      <Button title={t("Try again")} onPress={() => void dashboard.refetch()} busy={dashboard.isFetching} />
    </Card>;
  }
  return <>
    {celebrationUserId && !offline && !dashboard.isFetching && !dashboard.error &&
      <HomeCelebration userId={celebrationUserId} data={dashboard.data} language={language} />}
    <HomeScreen data={dashboard.data} language={language} name={name}
    nextLesson={path.data && progress.data ? homeNextLesson(path.data, progress.data) : undefined}
    word={{ data: word.data, pending: word.isPending, error: word.error, retry: () => void word.refetch() }}
    quiz={{ data: quiz.data, pending: quiz.isPending, error: quiz.error, retry: () => void quiz.refetch() }}
    quest={quests.data?.quests.find((item) => !item.state?.completed)} goQuest={goQuest}
    openLesson={openLesson} goLearn={goLearn} goReview={goReview} goProfile={goProfile} />
  </>;
}

function HomeLoading() {
  const color = usePalette();
  return <View style={{ gap: 14 }} accessibilityLiveRegion="polite">
    <PageHeading title="Getting your day ready" />
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ gap: 13 }}>
      <Card style={{ gap: 14 }}>
        <View style={{ backgroundColor: color.line, borderRadius: 6, width: "42%", height: 15 }} />
        <View style={{ backgroundColor: color.tint, borderRadius: 8, width: "25%", height: 28 }} />
        <View style={{ backgroundColor: color.tint, borderRadius: 5, height: 6 }} />
      </Card>
      <Card style={{ gap: 11 }}>
        <View style={{ backgroundColor: color.line, borderRadius: 6, width: "32%", height: 15 }} />
        <View style={{ backgroundColor: color.tint, borderRadius: 8, height: 45 }} />
      </Card>
    </View>
  </View>;
}

export function Learn({ token, language, openLesson, goReview, leaderboard }: Course & { openLesson: (id: string) => void; goReview: () => void; goDictionary: () => void; leaderboard?: ReactNode }) {
  const path = useQuery({ queryKey: ["path", language], queryFn: ({ signal }) => getLearningPath(language, signal) });
  const progress = useQuery({ queryKey: ["progress", language], queryFn: ({ signal }) => getProgress(token, language, signal) });
  if (path.isPending || progress.isPending) return <Loading label={t("Loading your learning path")} />;
  if (path.error || progress.error || !path.data || !progress.data) return <Problem error={path.error ?? progress.error} retry={() => { void path.refetch(); void progress.refetch(); }} />;
  return <LearnScreen path={path.data} progress={progress.data} openLesson={openLesson} goReview={goReview} leaderboard={leaderboard} />;
}
