import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { getQuests, replyToQuest, startQuest, type QuestItem, type QuestReply, type QuestState } from "@/lib/api/quests";
import type { Course } from "../home/LearnerScreens";
import { QuestChat } from "./QuestChat";
import { QuestVillageScreen } from "./QuestVillageScreen";
import { Button, Loading, Problem } from "../ui";
import { t } from "../i18n/translate";

export function Quest({ token, language, goDictionary }: Course & { goDictionary: (words: string[]) => void }) {
  const client = useQueryClient();
  const overview = useQuery({ queryKey: ["quests", language], queryFn: ({ signal }) => getQuests(token, language, signal) });
  const [selected, setSelected] = useState<string>();
  const [saved, setSaved] = useState<QuestState>();
  const [feedback, setFeedback] = useState<string>();
  const item = overview.data?.quests.find((quest) => quest.id === selected);
  const state = saved ?? item?.state;
  const ownName = overview.data?.quests.flatMap((quest) => quest.state?.answers ?? []).find((answer) => answer.step_id === "name")?.text
    ?? state?.answers.find((answer) => answer.step_id === "name")?.text ?? "";

  const start = useMutation({
    mutationFn: (quest: QuestItem) => startQuest(token, language, quest.id),
    onSuccess: (result, quest) => { setSelected(quest.id); setSaved(result); setFeedback(undefined); },
  });
  const reply = useMutation({
    mutationFn: (answer: QuestReply) => replyToQuest(token, language, selected!, answer),
    onSuccess: (result) => {
      setSaved(result.state);
      setFeedback(result.accepted ? undefined : result.feedback ?? t("Not quite. Let’s try that together."));
      void client.invalidateQueries({ queryKey: ["quests", language] });
    },
  });
  const leave = () => { setSelected(undefined); setSaved(undefined); setFeedback(undefined); reply.reset(); void overview.refetch(); };
  const send = (answer: { word_id: string } | { name: string }) => {
    if (!item || !state || state.completed || reply.isPending) return;
    reply.mutate({ expected_step: state.step_index, version: item.version, ...answer });
  };

  if (overview.isPending) return <Loading label={t("Loading Fidel Quest")} />;
  if (overview.error || !overview.data) return <Problem error={overview.error} retry={() => void overview.refetch()} />;
  if (selected && item && state) return <View style={{ gap: 10 }}>
    <Button kind="quiet" icon="back" title={t("Village")} onPress={leave} style={{ alignSelf: "flex-start" }} />
    <QuestChat language={language} item={item} state={state} bank={overview.data.bank} ownName={ownName}
      pending={reply.isPending} feedback={feedback} error={reply.error ?? undefined}
      onWord={(wordId) => send({ word_id: wordId })} onName={(name) => send({ name })} onLeave={leave} />
  </View>;
  return <>
    {start.error && <Problem error={start.error} />}
    <QuestVillageScreen overview={overview.data} language={language} onEnter={(quest) => start.mutate(quest)} goDictionary={goDictionary} pending={start.isPending} />
  </>;
}
