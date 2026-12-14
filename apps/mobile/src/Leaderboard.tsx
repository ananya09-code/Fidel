import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getLeaderboard, getLeaderboardProfile, updateLeaderboardProfile, type LeaderboardVisibility } from "@/lib/api/leaderboard";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { leaderboardEnabled, type LeaderboardPeriod } from "@/lib/leaderboard";
import type { ApiToken } from "./api";
import { LeaderboardNameForm, LeaderboardScreen, LeaderboardCard } from "./LeaderboardScreen";
import { Loading, Problem } from "./ui";

/** Mirrors the web's VITE_LEADERBOARD_ENABLED switch, so the page only appears once the API is live. */
export const showLeaderboard = leaderboardEnabled(process.env.EXPO_PUBLIC_LEADERBOARD_ENABLED);

// Kept under ["dashboard", language] so the refresh after every saved answer also updates the board.
const boardKey = (language: LearningLanguage, period: LeaderboardPeriod) => ["dashboard", language, "leaderboard", period];
const profileKey = ["leaderboard-profile"];

export function Leaderboard({ token, language: learning, goLearn }: { token: ApiToken; language: LearningLanguage; goLearn: () => void }) {
  const client = useQueryClient();
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [language, setLanguage] = useState(learning);
  const [editing, setEditing] = useState(false);
  const board = useQuery({ queryKey: boardKey(language, period), queryFn: ({ signal }) => getLeaderboard(token, language, period, signal), staleTime: 30_000 });
  const profile = useQuery({ queryKey: profileKey, queryFn: ({ signal }) => getLeaderboardProfile(token, signal), staleTime: 60_000 });
  const save = useMutation({
    mutationFn: (body: { visibility: LeaderboardVisibility; public_name: string }) => updateLeaderboardProfile(token, body),
    onSuccess: (result) => {
      client.setQueryData(profileKey, result);
      setEditing(false);
      void client.invalidateQueries({ queryKey: ["dashboard"], predicate: (query) => query.queryKey[2] === "leaderboard" });
    },
  });

  if (board.isPending) return <Loading label="Loading the leaderboard" />;
  if (board.isError) return <Problem error={board.error} retry={() => void board.refetch()} />;
  const prompt = profile.data && (editing || !profile.data.name_confirmed) ? <LeaderboardNameForm key={profile.data.public_name}
    profile={profile.data} title={editing ? "Edit the name others see" : "Choose the name others see"}
    submitLabel={editing ? "Save name" : "Save my choice"} pending={save.isPending} error={save.error}
    onSave={(body) => save.mutate(body)} onCancel={editing ? () => { setEditing(false); save.reset(); } : undefined} /> : undefined;
  return <LeaderboardScreen board={board.data} period={period} language={language} onPeriod={setPeriod} onLanguage={setLanguage}
    goLearn={goLearn} namePrompt={prompt} onEditName={profile.data && !editing ? () => setEditing(true) : undefined} />;
}

export function LeaderboardEntry({ token, language, onOpen }: { token: ApiToken; language: LearningLanguage; onOpen: () => void }) {
  const board = useQuery({ queryKey: boardKey(language, "week"), queryFn: ({ signal }) => getLeaderboard(token, language, "week", signal), staleTime: 30_000 });
  return <LeaderboardCard board={board.data} languageName={learningLanguages[language].name} onPress={onOpen} />;
}
