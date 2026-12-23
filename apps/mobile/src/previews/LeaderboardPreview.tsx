import { useState } from "react";
import type { Leaderboard, LeaderboardProfile } from "@/lib/api/leaderboard";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import type { LeaderboardPeriod } from "@/lib/leaderboard";
import { LeaderboardNameForm, LeaderboardScreen, LeaderboardCard } from "../leaderboard/LeaderboardScreen";

// Sample learners for the design preview only. The signed-in app always reads /api/v1/leaderboard.
const sampleNames = ["Hana T.", "Abel K.", "Meron G.", "Liya B.", "Dawit A.", "Sara M.", "Yonas F."];
const weekWords = [42, 35, 31, 24, 19, 12, 7];

function sampleBoard(language: LearningLanguage, period: LeaderboardPeriod, profile: LeaderboardProfile): Leaderboard {
  const scale = period === "week" ? 1 : 9;
  const mine = (period === "week" ? 16 : 140);
  const hidden = profile.visibility === "hidden";
  const others = sampleNames.map((name, index) => ({ name, words: weekWords[index] * scale, streak: [12, 0, 6, 3, 0, 9, 1][index] }));
  const all = hidden ? others : [...others, { name: profile.public_name, words: mine, streak: 4, me: true }];
  const ranked = all.sort((a, b) => b.words - a.words).map((item, index) => ({
    rank: index + 1, public_name: item.name, words_learned: item.words, streak_days: item.streak, is_me: "me" in item,
  }));
  const myRank = ranked.find((entry) => entry.is_me)?.rank ?? null;
  const reset = new Date(); reset.setDate(reset.getDate() + ((8 - reset.getDay()) % 7 || 7)); reset.setHours(0, 0, 0, 0);
  return {
    period, language_code: language, week_start: new Date().toISOString(), resets_at: reset.toISOString(),
    participants: ranked.length, entries: ranked,
    me: { rank: hidden ? null : myRank, public_name: profile.public_name, words_learned: mine, streak_days: 4,
      visibility: profile.visibility, name_confirmed: profile.name_confirmed, in_entries: !hidden },
  };
}

const initialProfile: LeaderboardProfile = { visibility: "everyone", public_name: "Selam W.", default_name: "Selam W.", name_confirmed: false };

export function LeaderboardPreview({ language: learning, goLearn }: { language: LearningLanguage; goLearn: () => void }) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [language, setLanguage] = useState(learning);
  const [profile, setProfile] = useState(initialProfile);
  const [editing, setEditing] = useState(false);
  const prompt = editing || !profile.name_confirmed ? <LeaderboardNameForm key={profile.public_name + editing} profile={profile}
    title={editing ? "Edit the name others see" : "Choose the name others see"} submitLabel={editing ? "Save name" : "Save my choice"}
    onSave={(body) => { setProfile({ ...profile, ...body, name_confirmed: true }); setEditing(false); }}
    onCancel={editing ? () => setEditing(false) : undefined} /> : undefined;
  return <LeaderboardScreen board={sampleBoard(language, period, profile)} period={period} language={language}
    onPeriod={setPeriod} onLanguage={setLanguage} goLearn={goLearn} namePrompt={prompt}
    onEditName={editing ? undefined : () => setEditing(true)} />;
}

export function LeaderboardPreviewCard({ language, onPress }: { language: LearningLanguage; onPress: () => void }) {
  return <LeaderboardCard board={sampleBoard(language, "week", { ...initialProfile, name_confirmed: true })}
    languageName={learningLanguages[language].name} onPress={onPress} />;
}
