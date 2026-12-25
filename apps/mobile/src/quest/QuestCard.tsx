import { Image, StyleSheet, Text, View } from "react-native";
import type { QuestItem } from "@/lib/api/quests";
import { characterForQuest } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { grow, Icon, Label, Press, row, usePalette } from "../ui";
import { t, tn } from "../i18n/translate";

export function QuestCard({ language, quest, onPress }: {
  language: LearningLanguage;
  quest?: QuestItem;
  onPress: () => void;
}) {
  const color = usePalette();
  const title = quest?.title ?? t("Visit the village");
  const missing = quest?.missing_words.length ?? 0;
  let detail = t("Explore village conversations");
  if (quest) {
    const guide = characterForQuest(language, quest.id, quest.character).name;
    detail = quest.locked ? t("See how to visit {guide}", { guide }) : quest.state ? t("Continue with {guide}", { guide }) : t("Chat with {guide}", { guide });
    if (missing) detail = tn(missing, "Collect {count} more word", "Collect {count} more words");
  }

  return <Press label={t("Fidel Quest. {title}. {detail}", { title, detail })} onPress={onPress}
    style={[row, styles.card, { backgroundColor: color.paper, borderColor: color.line }]}>
    <View style={[grow, { gap: 3, paddingVertical: 14 }]}>
      <Text style={[styles.kicker, { color: color.success }]}>{t("FIDEL QUEST")}</Text>
      <Text style={[styles.title, { color: color.ink }]}>{title}</Text>
      <Label muted size={13}>{detail}</Label>
    </View>
    <Image accessible={false} style={styles.scene} resizeMode="contain"
      source={color.dark ? require("../../assets/quest/village-dark.png") : require("../../assets/quest/village.png")} />
    <View style={[styles.action, { backgroundColor: color.tint }]}>
      <Icon name={quest?.locked ? "lock" : "arrow"} size={17} tint={color.ink} />
    </View>
  </Press>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, gap: 8 },
  scene: { width: "30%", maxWidth: 108, aspectRatio: 680 / 620 },
  kicker: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.2 },
  title: { fontFamily: "Merriweather", fontSize: 17, lineHeight: 24 },
  action: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
