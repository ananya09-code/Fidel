import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import type { Leaderboard, LeaderboardEntry, LeaderboardProfile, LeaderboardVisibility } from "@/lib/api/leaderboard";
import { learningLanguageCodes, learningLanguages, type LearningLanguage } from "@/lib/languages";
import {
  avatarTone, initials, leaderboardPeriods, podiumOrder, type LeaderboardPeriod,
} from "@/lib/leaderboard";
import { Button, Icon, Label, Press, Problem, row, Teacher, usePalette } from "../ui";
import { myHeadline, myRowMessage, noelLine, periodLabels, resetLabel } from "./leaderboard-copy";
import { courseName, dayStreak, wordCount } from "../i18n/labels";
import { t, tn } from "../i18n/translate";

const tones = {
  ink: { light: "#24583d", dark: "#548c5b", text: "#ffffff" },
  gold: { light: "#e9a033", dark: "#e9a033", text: "#25372c" },
  clay: { light: "#c65b1d", dark: "#c65b1d", text: "#ffffff" },
  sage: { light: "#8db584", dark: "#8db584", text: "#193b31" },
} as const;

/** Initials inside Fidel's diamond, the same mark the web leaderboard uses. */
export function Diamond({ name, size = 40 }: { name: string; size?: number }) {
  const color = usePalette();
  const tone = tones[avatarTone(name)];
  const side = size * 0.72;
  return <View accessible={false} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
    <View style={{ position: "absolute", width: side, height: side, borderRadius: size * 0.14,
      backgroundColor: color.dark ? tone.dark : tone.light, transform: [{ rotate: "45deg" }] }} />
    <Text style={{ fontFamily: "ManropeBold", fontSize: size * 0.28, color: tone.text }}>{initials(name)}</Text>
  </View>;
}

/** A quiet row of gold diamonds, Fidel's tibeb strip. */
function Tibeb({ count = 5, faded = false }: { count?: number; faded?: boolean }) {
  const color = usePalette();
  return <View accessible={false} style={[row, { gap: 6, opacity: faded ? 0.5 : 1 }]}>
    {Array.from({ length: count }, (_, index) => <View key={index} style={{ width: 6, height: 6, backgroundColor: index % 2 ? "transparent" : color.gold,
      borderWidth: 1, borderColor: color.gold, transform: [{ rotate: "45deg" }] }} />)}
  </View>;
}

function You() {
  const color = usePalette();
  return <View style={[styles.you, { backgroundColor: color.gold }]}><Text style={[styles.youText, { color: color.goldInk }]}>{t("YOU")}</Text></View>;
}

/** One place on the board, for screen readers. */
const placeLabel = (entry: LeaderboardEntry) => [t("Rank {rank}", { rank: entry.rank }), entry.public_name, entry.is_me && t("you"), wordCount(entry.words_learned)]
  .filter(Boolean).join(", ");
const words = (count: number) => tn(count, "word", "words");

type ViewProps = {
  board: Leaderboard;
  period: LeaderboardPeriod;
  language: LearningLanguage;
  onPeriod: (period: LeaderboardPeriod) => void;
  onLanguage: (language: LearningLanguage) => void;
  goLearn: () => void;
  namePrompt?: ReactNode;
  onEditName?: () => void;
};

export function LeaderboardScreen({ board, period, language, onPeriod, onLanguage, goLearn, namePrompt, onEditName }: ViewProps) {
  const color = usePalette();
  const me = board.me;
  const languageName = courseName(language);
  const top = board.entries.slice(0, 3);
  const rest = board.entries.slice(3);
  const card = { backgroundColor: color.panel, borderColor: color.line };

  return <View style={styles.page}>
    <View style={{ gap: 4 }}>
      <Text style={[styles.kicker, { color: color.muted }]}>{languageName.toUpperCase()} · {period === "week" ? t("THIS WEEK") : t("ALL TIME")}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{t("Leaderboard")}</Text>
      <Label size={14} muted>{t("Word by word, together. Each word you learn counts once.")}</Label>
    </View>

    {me && <View style={[row, styles.card, styles.me, card]} accessibilityLabel={`${t("Your place")}. ${myHeadline(me)}. ${tn(me.words_learned, "{count} word learned", "{count} words learned")}.`}>
      <Diamond name={me.public_name} size={52} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.meTitle, { color: color.ink }]}>{myHeadline(me)}</Text>
        <Label size={13} muted>{period === "week" ? tn(me.words_learned, "{count} word learned this week", "{count} words learned this week") : tn(me.words_learned, "{count} word learned", "{count} words learned")}</Label>
        {me.streak_days > 0 && <Label size={12} muted>{dayStreak(me.streak_days)}</Label>}
        {onEditName && <Press label={t("Edit your leaderboard name")} onPress={onEditName} style={[row, { gap: 4, minHeight: 32, alignSelf: "flex-start" }]}>
          <Label size={13} strong style={{ color: color.success }}>{t("{public_name} · Edit name", { public_name: me.public_name })}</Label>
        </Press>}
      </View>
    </View>}

    {namePrompt}

    <View style={{ gap: 10 }}>
      <View style={[row, styles.tabs, { backgroundColor: color.tint }]} accessibilityRole="tablist">
        {leaderboardPeriods.map((item) => {
          const selected = period === item.value;
          return <Press key={item.value} label={t(periodLabels[item.value])} selected={selected} onPress={() => onPeriod(item.value)}
            style={[styles.tab, selected && { backgroundColor: color.panel }]}>
            <Label size={14} strong={selected} muted={!selected}>{t(periodLabels[item.value])}</Label>
          </Press>;
        })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[row, { gap: 6 }]} accessibilityLabel={t("Language")}>
        {learningLanguageCodes.map((code) => {
          const selected = code === language;
          return <Press key={code} label={courseName(code)} selected={selected} onPress={() => onLanguage(code)}
            style={[styles.chip, { backgroundColor: selected ? color.ink : color.panel, borderColor: selected ? color.ink : color.line }]}>
            <Label size={13} strong style={{ color: selected ? color.paper : color.ink }}>{courseName(code)}</Label>
          </Press>;
        })}
      </ScrollView>
      {period === "week" && <Label size={12} muted style={{ paddingHorizontal: 2 }}>{resetLabel(board.resets_at)}</Label>}
    </View>

    {board.entries.length === 0 ? <View style={[styles.card, card, { gap: 12, alignItems: "flex-start" }]}>
      <View style={[row, { gap: 12 }]}>
        <Teacher size={44} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.meTitle, { color: color.ink }]}>{period === "week" ? t("A fresh week of {languageName}", { languageName }) : t("No {languageName} words learned yet", { languageName })}</Text>
          <Label size={14} muted>{noelLine(0, period)}</Label>
        </View>
      </View>
      <Button title={t("Start learning")} kind="gold" icon="arrow" onPress={goLearn} style={{ alignSelf: "stretch", minHeight: 50, borderRadius: 14 }} />
    </View> : <>
      <View style={[row, styles.podium]} accessibilityLabel={t("Top three")}>
        {podiumOrder(top).map((entry) => <Podium key={`${entry.rank}-${entry.public_name}`} entry={entry} />)}
      </View>

      {rest.length > 0 && <View style={[styles.list, card]}>
        {rest.map((entry, index) => <Row key={`${entry.rank}-${entry.public_name}-${entry.is_me}`} entry={entry} first={index === 0} />)}
      </View>}

      {me && !me.in_entries && <View style={[row, styles.pinned, { backgroundColor: color.tint, borderColor: color.line }]}>
        <Text style={[styles.rank, { color: color.muted }]}>{me.rank ?? "–"}</Text>
        <Diamond name={me.public_name} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={[row, { gap: 6 }]}><Label size={15} strong numberOfLines={1}>{me.public_name}</Label><You /></View>
          <Label size={12} muted>{myRowMessage(me, period)}</Label>
        </View>
      </View>}

      <View style={[row, { justifyContent: "center", gap: 10, paddingTop: 2 }]}>
        <Tibeb count={3} faded />
        <Label size={12} muted>{period === "week" ? tn(board.participants, "{count} learner learning {languageName} this week", "{count} learners learning {languageName} this week", { languageName }) : tn(board.participants, "{count} learner learning {languageName}", "{count} learners learning {languageName}", { languageName })}</Label>
        <Tibeb count={3} faded />
      </View>
    </>}
  </View>;
}

function Podium({ entry }: { entry: LeaderboardEntry }) {
  const color = usePalette();
  const first = entry.rank === 1;
  const height = first ? 92 : entry.rank === 2 ? 68 : 52;
  return <View style={styles.place} accessibilityLabel={placeLabel(entry)}>
    <Diamond name={entry.public_name} size={first ? 64 : 50} />
    <View style={[row, { gap: 4, maxWidth: "100%" }]}>
      <Label size={14} strong numberOfLines={1} style={{ flexShrink: 1, textAlign: "center" }}>{entry.public_name}</Label>
    </View>
    {entry.is_me && <You />}
    <Label size={12} muted><Text style={{ fontFamily: "ManropeBold", color: color.ink }}>{entry.words_learned}</Text> {words(entry.words_learned)}</Label>
    <View style={[styles.step, { height, backgroundColor: first ? (color.dark ? "#26402f" : "#203e33") : color.tint }]}>
      <Tibeb count={first ? 5 : 3} faded={!first} />
      <Text style={[styles.stepRank, { color: first ? color.gold : color.muted }]}>{entry.rank}</Text>
    </View>
  </View>;
}

function Row({ entry, first }: { entry: LeaderboardEntry; first: boolean }) {
  const color = usePalette();
  return <View accessibilityLabel={placeLabel(entry)}
    style={[row, styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
      entry.is_me && { backgroundColor: color.tint }]}>
    <Text style={[styles.rank, { color: color.muted }]}>{entry.rank}</Text>
    <Diamond name={entry.public_name} size={36} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <View style={[row, { gap: 6 }]}><Label size={15} strong numberOfLines={1} style={{ flexShrink: 1 }}>{entry.public_name}</Label>{entry.is_me && <You />}</View>
      {entry.streak_days > 0 && <Label size={12} muted>{dayStreak(entry.streak_days)}</Label>}
    </View>
    <View style={{ alignItems: "flex-end" }}>
      <Text style={[styles.count, { color: color.ink }]}>{entry.words_learned}</Text>
      <Label size={11} muted>{words(entry.words_learned)}</Label>
    </View>
  </View>;
}

/** Choose the name others see, or hide from the leaderboard. */
export function LeaderboardNameForm({ profile, title, submitLabel, pending, error, onSave, onCancel }: {
  profile: LeaderboardProfile; title: string; submitLabel: string; pending?: boolean; error?: Error | null;
  onSave: (body: { visibility: LeaderboardVisibility; public_name: string }) => void; onCancel?: () => void;
}) {
  const color = usePalette();
  const [name, setName] = useState(profile.public_name);
  const [visible, setVisible] = useState(profile.visibility === "everyone");
  const [focused, setFocused] = useState(false);
  const trimmed = name.trim();
  const valid = trimmed.length >= 3 && trimmed.length <= 24;
  return <View style={[styles.card, { backgroundColor: color.panel, borderColor: color.line, gap: 12 }]}>
    <View style={{ gap: 3 }}>
      <Text style={[styles.kicker, { color: color.muted }]}>{t("YOUR LEADERBOARD NAME")}</Text>
      <Text accessibilityRole="header" style={[styles.meTitle, { color: color.ink }]}>{title}</Text>
      <Label size={13} muted>{t("Your full name and email are never shown.")}</Label>
    </View>
    <TextInput accessibilityLabel={t("Name on the leaderboard")} value={name} maxLength={24} autoComplete="nickname"
      onChangeText={setName} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholderTextColor={color.muted}
      placeholder={profile.default_name}
      style={[styles.input, { color: color.ink, borderColor: focused ? color.gold : color.line, backgroundColor: color.paper }]} />
    <Label size={12} muted>{t("3 to 24 characters. Suggested: {default_name}", { default_name: profile.default_name })}</Label>
    <View style={[row, styles.previewRow, { backgroundColor: color.tint }]} accessibilityLiveRegion="polite">
      {visible ? <><Diamond name={trimmed || profile.default_name} size={34} /><Label size={14} strong>{trimmed || profile.default_name}</Label></>
        : <Label size={14} muted>{t("Hidden from the leaderboard")}</Label>}
    </View>
    <View style={[row, { gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Label size={14} strong>{t("Show me on the leaderboard")}</Label>
        <Label size={12} muted>{t("Turn off to hide. You keep every word you learn.")}</Label>
      </View>
      <Switch accessibilityLabel={t("Show me on the leaderboard")} value={visible} onValueChange={setVisible}
        trackColor={{ true: color.success, false: color.line }} thumbColor="#ffffff" />
    </View>
    {error && <Problem error={error} />}
    <View style={[row, { gap: 10 }]}>
      {onCancel && <Button title={t("Cancel")} kind="quiet" onPress={onCancel} disabled={pending} style={{ flex: 1, minHeight: 48 }} />}
      <Button title={submitLabel} kind="gold" busy={pending} disabled={!valid} style={{ flex: 1.4, minHeight: 48, borderRadius: 14 }}
        onPress={() => onSave({ visibility: visible ? "everyone" : "hidden", public_name: trimmed })} />
    </View>
  </View>;
}

/** Home and Learn card: your place this week beside a small podium of the top three. */
export function LeaderboardCard({ board, languageName, onPress }: { board?: Leaderboard; languageName: string; onPress: () => void }) {
  const color = usePalette();
  const me = board?.me;
  const ranked = me && me.rank !== null && me.words_learned > 0;
  const headline = ranked ? t("You’re #{rank} this week", { rank: me.rank ?? "" }) : me?.visibility === "hidden" ? t("You’re learning quietly") : t("Climb the board, word by word");
  const detail = ranked
    ? tn(me.words_learned, "{count} word learned in {languageName} so far.", "{count} words learned in {languageName} so far.", { languageName })
    : t("Every {languageName} word you learn this week moves you up.", { languageName });
  const byRank = new Map((board?.entries ?? []).slice(0, 3).map((entry) => [entry.rank, entry]));
  return <Press label={t("Leaderboard. {headline}. {detail}", { headline, detail })} onPress={onPress}
    style={[styles.lbCard, { backgroundColor: color.panel, borderColor: color.line }]}>
    <View style={[row, { gap: 10 }]}>
      <View style={[row, { gap: 7, flex: 1 }]}>
        <View style={{ width: 6, height: 6, backgroundColor: color.gold, transform: [{ rotate: "45deg" }] }} />
        <Text style={[styles.kicker, { color: color.success }]}>{t("LEADERBOARD · THIS WEEK")}</Text>
      </View>
      <View style={[styles.cardArrow, { backgroundColor: color.tint }]}><Icon name="arrow" size={15} tint={color.ink} /></View>
    </View>
    <View style={{ gap: 3, paddingRight: 8 }}>
      <Text style={[styles.cardTitle, { color: color.ink }]}>{headline}</Text>
      <Label muted size={13}>{detail}</Label>
    </View>
    <View style={[row, { alignItems: "flex-end", justifyContent: "space-between", gap: 12 }]}>
      <Label size={13} strong style={{ color: color.success, paddingBottom: 14 }}>{t("See the board")}</Label>
      <View accessible={false} style={[row, styles.mini]}>
        {[2, 1, 3].map((place) => {
          const entry = byRank.get(place);
          const first = place === 1;
          const size = first ? 40 : 32;
          return <View key={place} style={{ alignItems: "center", width: first ? 46 : 40 }}>
            {entry ? <Diamond name={entry.public_name} size={size} />
              : <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: size * 0.55, height: size * 0.55, borderRadius: 4, borderWidth: 1.5, borderColor: color.gold, transform: [{ rotate: "45deg" }] }} />
              </View>}
            <View style={[styles.miniStep, { height: first ? 38 : place === 2 ? 28 : 20,
              backgroundColor: first ? (color.dark ? "#26402f" : "#203e33") : color.tint }]}>
              <Text style={[styles.miniRank, { color: first ? color.gold : color.muted }]}>{place}</Text>
            </View>
          </View>;
        })}
      </View>
    </View>
  </Press>;
}
const styles = StyleSheet.create({
  page: { gap: 18 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  title: { fontFamily: "Merriweather", fontSize: 30, lineHeight: 40, letterSpacing: -0.6 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16 },
  me: { gap: 14 },
  meTitle: { fontFamily: "Merriweather", fontSize: 19, lineHeight: 26 },
  tabs: { padding: 4, borderRadius: 999, alignSelf: "flex-start" },
  tab: { minHeight: 40, paddingHorizontal: 18, borderRadius: 999, justifyContent: "center" },
  chip: { minHeight: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, justifyContent: "center" },
  podium: { alignItems: "flex-end", gap: 8, paddingTop: 6 },
  place: { flex: 1, minWidth: 0, alignItems: "center", gap: 4 },
  step: { alignSelf: "stretch", marginTop: 6, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: "center", paddingTop: 10, gap: 4 },
  stepRank: { fontFamily: "Merriweather", fontSize: 26, lineHeight: 34 },
  list: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  row: { minHeight: 62, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  rank: { width: 22, textAlign: "center", fontFamily: "ManropeBold", fontSize: 14 },
  count: { fontFamily: "ManropeBold", fontSize: 17, lineHeight: 22 },
  you: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  youText: { fontFamily: "ManropeBold", fontSize: 9, letterSpacing: 0.8 },
  pinned: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  input: { minHeight: 50, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, fontFamily: "Manrope", fontSize: 15 },
  previewRow: { minHeight: 50, borderRadius: 14, paddingHorizontal: 12, gap: 10 },
  lbCard: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingTop: 14, gap: 8, overflow: "hidden" },
  cardTitle: { fontFamily: "Merriweather", fontSize: 17, lineHeight: 24 },
  mini: { alignItems: "flex-end", gap: 4 },
  miniStep: { alignSelf: "stretch", marginTop: 4, borderTopLeftRadius: 8, borderTopRightRadius: 8, alignItems: "center", justifyContent: "center" },
  miniRank: { fontFamily: "ManropeBold", fontSize: 11 },
  cardArrow: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
