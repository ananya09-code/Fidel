import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import type { QuestItem, QuestOverview } from "@/lib/api/quests";
import { characterForQuest } from "@/lib/character-cast";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { CharacterAvatar } from "../shared/Character";
import { missingQuestSearches } from "../dictionary/dictionary-state";
import { Rise } from "../home/HomeScreen";
import { Audio, Button, Icon, Label, Press, row, usePalette, WordText, Text } from "../ui";
import { courseName, meaningLine } from "../i18n/labels";
import { t, tn } from "../i18n/translate";

type Props = {
  overview: QuestOverview;
  language: LearningLanguage;
  onEnter: (quest: QuestItem) => void;
  goDictionary: (words: string[]) => void;
  pending?: boolean;
};

const houses = [
  { x: 137, y: 242 }, { x: 506, y: 310 }, { x: 351, y: 206 },
  { x: 213, y: 472 }, { x: 479, y: 515 },
];

export function QuestVillageScreen({ overview, language, onEnter, goDictionary, pending = false }: Props) {
  const color = usePalette();
  const [mapWidth, setMapWidth] = useState(340);
  const [inspected, setInspected] = useState<string>();
  const [limit, setLimit] = useState(12);
  const next = overview.quests.find((quest) => !quest.state?.completed) ?? overview.quests.at(-1);
  const searches = next ? missingQuestSearches(next) : [];
  const guide = next ? characterForQuest(language, next.id, next.character) : undefined;
  const visited = overview.quests.filter((quest) => quest.state?.completed).length;
  const compact = mapWidth < 400;
  const scale = mapWidth / 680;
  const word = overview.bank.find((entry) => entry.id === inspected);

  return <View style={styles.page}>
    <Rise order={0}>
      <View style={styles.intro}>
        <Text style={[styles.kicker, { color: color.muted }]}>{t("{language} · CONVERSATIONS", { language: courseName(language).toUpperCase() })}</Text>
        <Text accessibilityRole="header" style={[styles.pageTitle, { color: color.ink }]}>{t("Fidel Quest")}</Text>
        <Label muted size={14}>{t("A few words. A new place to belong.")}</Label>
        <View style={[row, styles.progressRow]}>
          <View style={[styles.track, { backgroundColor: color.tint }]}>
            <View style={[styles.trackFill, { backgroundColor: color.gold, width: `${overview.quests.length ? (visited / overview.quests.length) * 100 : 0}%` }]} />
          </View>
          <Label muted size={12}>{t("{visited} of {count} visited", { visited, count: overview.quests.length })}</Label>
        </View>
      </View>
    </Rise>

    <Rise order={1}>
      <View style={[styles.mapCard, { borderColor: color.line, backgroundColor: color.panel }]}>
        <View onLayout={(event) => setMapWidth(event.nativeEvent.layout.width)} style={[styles.map, { backgroundColor: color.paper }]}>
          <Image source={color.dark ? require("../../assets/quest/village-dark.png") : require("../../assets/quest/village.png")}
            resizeMode="stretch" style={styles.mapImage} />
          <View style={styles.trailTag}><Label strong size={12} style={{ color: "#f8faf7" }}>{t("The village trail")}</Label></View>
          {overview.quests.slice(0, houses.length).map((quest, index) => {
            const house = houses[index];
            const name = characterForQuest(language, quest.id, quest.character).name;
            const done = Boolean(quest.state?.completed);
            const isNext = quest.id === next?.id && !done;
            const open = done || !quest.locked;
            return <Press key={quest.id} label={`${t("{title} with {name}", { title: quest.title, name })}${done ? `, ${t("visited")}` : quest.locked ? `, ${t("locked")}` : ""}`}
              disabled={pending || !open} dimDisabled={false} onPress={() => onEnter(quest)}
              style={[styles.house, compact && { height: 62 }, { left: house.x * scale - 44, top: house.y * scale - (compact ? 31 : 44) }]}>
              <View style={[styles.badge, isNext && styles.badgeNext, {
                backgroundColor: open ? color.gold : color.panel, borderColor: isNext ? color.panel : open ? color.gold : color.line }]}>
                {done || quest.locked ? <Icon name={done ? "check" : "lock"} size={13} tint={done ? color.goldInk : color.muted} /> :
                  <Label strong size={12} style={{ color: color.goldInk }}>{index + 1}</Label>}
              </View>
              <View style={[styles.houseLabel, compact && { paddingHorizontal: 3 }, { backgroundColor: color.panel, borderColor: isNext ? color.gold : color.line, opacity: open ? 1 : 0.86 }]}>
                {!compact && <Label strong size={12} numberOfLines={2} style={styles.center}>{quest.title}</Label>}
                <Label strong={compact} muted={!compact} size={12} numberOfLines={1}>{name}</Label>
              </View>
            </Press>;
          })}
        </View>
        <View style={[row, styles.mapNote, { borderColor: color.line }]}>
          <Icon name="lock" size={13} tint={color.muted} />
          <Label muted size={12} style={styles.grow}>{t("Finish a conversation to open the next door.")}</Label>
        </View>
      </View>
    </Rise>

    {next && <Rise order={2}>
      <View style={[styles.card, { backgroundColor: color.tint, borderColor: color.line }]}>
        <View style={[row, styles.nextHead]}>
          <CharacterAvatar size={54} language={language} questId={next.id} cast={next.character} background={color.panel} ring={color.gold} />
          <View style={styles.grow}>
            <Text style={[styles.kicker, { color: color.muted }]}>{next.state?.completed ? t("VISITED") : next.state ? t("IN PROGRESS") : t("NEXT DOOR")} · {t("WITH {name}", { name: guide?.name.toUpperCase() ?? "" })}</Text>
            <Text style={[styles.cardTitle, { color: color.ink }]}>{next.title}</Text>
          </View>
        </View>
        <Label muted size={14}>{next.description}</Label>

        {next.required.length > 0 && <View style={styles.pack}>
          <View style={[row, styles.between]}>
            <Text style={[styles.kicker, { color: color.muted }]}>{t("PACK FOR THIS CHAT")}</Text>
            <Label muted size={12}>{tn(next.required.length, "{collected} of {count} word", "{collected} of {count} words", { collected: next.required.length - next.missing_words.length })}</Label>
          </View>
          <View style={styles.chips}>
            {next.required.map((term) => {
              const missing = next.missing_words.includes(term.key);
              return <View key={term.key} style={[row, styles.packChip, { backgroundColor: color.panel, borderColor: missing ? color.line : color.success }]}>
                <Icon name={missing ? "lock" : "check"} size={13} tint={missing ? color.muted : color.success} />
                <View>
                  <WordText size={15}>{term.text}</WordText>
                  <Label muted size={12}>{meaningLine(term.english, term.amharic)}</Label>
                </View>
              </View>;
            })}
          </View>
        </View>}

        {next.reasons.map((reason) => <Label key={reason} muted size={12}>{t(reason)}</Label>)}
        <Button primary title={next.state?.completed ? t("Revisit conversation") : next.state ? t("Continue conversation") : t("Start conversation")}
          icon="arrow" busy={pending} disabled={pending || (next.locked && !next.state?.completed)} onPress={() => onEnter(next)} style={styles.wide} />
        {searches.length > 0 && <Button kind="quiet" title={t("Find the missing words")} icon="arrow" onPress={() => goDictionary(searches)} />}
      </View>
    </Rise>}

    <Rise order={3}>
      <View style={[styles.card, { backgroundColor: color.panel, borderColor: color.line }]}>
        <View style={[row, styles.between]}>
          <Text style={[styles.kicker, { color: color.muted }]}>{t("WORDS IN YOUR POUCH")}</Text>
          <Label muted size={12}>{t("{count} collected", { count: overview.bank.length })}</Label>
        </View>
        {overview.bank.length ? <>
          <Label muted size={12}>{t("Tap a word to see its meaning and hear it.")}</Label>
          <View style={styles.chips}>
            {overview.bank.slice(0, limit).map((entry) => {
              const chosen = inspected === entry.id;
              return <Press key={entry.id} label={`${entry.text}, ${entry.meaning}`} expanded={chosen}
                onPress={() => setInspected(chosen ? undefined : entry.id)}
                style={[styles.pouchChip, { backgroundColor: chosen ? color.tint : color.paper, borderColor: chosen ? color.gold : color.line }]}>
                <WordText size={15} selectable={false}>{entry.text}</WordText>
              </Press>;
            })}
          </View>
          {word && <View style={[styles.detail, { backgroundColor: color.tint }]}>
            <View style={styles.grow}>
              <WordText size={20}>{word.text}</WordText>
              <Label size={13}>{meaningLine(word.meaning, word.amharic, t("Amharic not available yet"))}</Label>
            </View>
            {word.audio_url ? <Audio url={word.audio_url} label={word.text} compact /> : <Label muted size={12}>{t("No recording yet")}</Label>}
          </View>}
          {overview.bank.length > limit && <Button title={t("More words")} kind="quiet" onPress={() => setLimit(limit + 12)} />}
        </> : <Label muted size={13}>{t("Learn a word to start filling your pouch.")}</Label>}
      </View>
    </Rise>
  </View>;
}

const styles = StyleSheet.create({
  page: { gap: 18 },
  intro: { gap: 4 },
  kicker: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.3 },
  pageTitle: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  progressRow: { gap: 10, marginTop: 8 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3 },
  mapCard: { borderWidth: 1, borderRadius: 22, overflow: "hidden" },
  map: { width: "100%", aspectRatio: 680 / 620 },
  mapImage: { width: "100%", height: "100%" },
  trailTag: { position: "absolute", top: 10, alignSelf: "center", backgroundColor: "#193b31", paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12 },
  house: { position: "absolute", width: 88, height: 96, alignItems: "center", justifyContent: "space-between" },
  badge: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  badgeNext: { borderWidth: 3, width: 32, height: 32, borderRadius: 16 },
  houseLabel: { alignItems: "center", paddingHorizontal: 7, paddingVertical: 4, borderRadius: 10, borderWidth: 1, maxWidth: 88 },
  center: { textAlign: "center" },
  mapNote: { gap: 8, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: 1 },
  grow: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  nextHead: { gap: 12 },
  cardTitle: { fontFamily: "Merriweather", fontSize: 20, lineHeight: 28, letterSpacing: -0.3 },
  pack: { gap: 8 },
  between: { justifyContent: "space-between" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  packChip: { gap: 8, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14, borderWidth: 1 },
  wide: { alignSelf: "stretch" },
  pouchChip: { minHeight: 42, paddingHorizontal: 13, justifyContent: "center", borderRadius: 21, borderWidth: 1 },
  detail: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14 },
});
