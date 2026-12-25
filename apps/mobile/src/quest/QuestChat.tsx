import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import type { QuestBankWord, QuestItem, QuestState } from "@/lib/api/quests";
import { characterForQuest } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { CharacterAvatar } from "../shared/Character";
import { Rise } from "../home/HomeScreen";
import { DoneMark } from "../lesson/LessonViews";
import { Button, Icon, Label, Press, Problem, row, usePalette, WordText, Text } from "../ui";
import { meaningLine, orderedMeanings } from "../i18n/labels";
import { t } from "../i18n/translate";

export const fidelFamilies = [
  "ሀሁሂሃሄህሆ", "ለሉሊላሌልሎ", "ሐሑሒሓሔሕሖ", "መሙሚማሜምሞ", "ሠሡሢሣሤሥሦ", "ረሩሪራሬርሮ",
  "ሰሱሲሳሴስሶ", "ሸሹሺሻሼሽሾ", "ቀቁቂቃቄቅቆ", "ቐቑቒቓቔቕቖ", "በቡቢባቤብቦ", "ተቱቲታቴትቶ",
  "ቸቹቺቻቼችቾ", "ኀኁኂኃኄኅኆ", "ነኑኒናኔንኖ", "ኘኙኚኛኜኝኞ", "አኡኢኣኤእኦ", "ከኩኪካኬክኮ",
  "ኸኹኺኻኼኽኾ", "ወዉዊዋዌውዎ", "ዐዑዒዓዔዕዖ", "ዘዙዚዛዜዝዞ", "ዠዡዢዣዤዥዦ", "የዩዪያዬይዮ",
  "ደዱዲዳዴድዶ", "ጀጁጂጃጄጅጆ", "ገጉጊጋጌግጎ", "ጠጡጢጣጤጥጦ", "ጨጩጪጫጬጭጮ", "ጰጱጲጳጴጵጶ",
  "ጸጹጺጻጼጽጾ", "ፀፁፂፃፄፅፆ", "ፈፉፊፋፌፍፎ", "ፐፑፒፓፔፕፖ", "ቨቩቪቫቬቭቮ",
];

/**
 * A Quest conversation laid out as a chat. It only draws what it is given: the caller saves replies
 * and passes back the saved state, so a reply never shows as sent until the server accepts it.
 */
export function QuestChat({ language, item, state, bank, ownName, pending, feedback, error, onWord, onName, onLeave, sample }: {
  language: LearningLanguage;
  item: QuestItem;
  state: QuestState;
  bank: QuestBankWord[];
  ownName: string;
  pending: boolean;
  feedback?: string;
  error?: unknown;
  onWord: (wordId: string) => void;
  onName: (name: string) => void;
  onLeave: () => void;
  sample?: boolean;
}) {
  const color = usePalette();
  const host = characterForQuest(language, item.id, item.character);
  const step = state.completed ? undefined : item.steps[state.step_index];
  const fill = (value: string) => value.replaceAll("{name}", ownName);
  const bankWord = (value: string) => bank.find((word) => word.id === value);
  const total = Math.max(item.steps.length, 1);
  const userInk = color.dark ? "#2f5a49" : "#1f4537";

  return <View style={styles.page}>
    <View style={[row, styles.header, { backgroundColor: color.panel, borderColor: color.line }]}>
      <CharacterAvatar size={52} language={language} questId={item.id} cast={item.character} background={color.tint} ring={color.gold} />
      <View style={styles.headerText}>
        <Text style={[styles.kicker, { color: color.muted }]}>{item.title.toUpperCase()}</Text>
        <Text numberOfLines={1} style={[styles.hostName, { color: color.ink }]}>{host.name}</Text>
        <View style={[row, styles.progressRow]}>
          <View style={[styles.track, { backgroundColor: color.tint }]}>
            <View style={[styles.trackFill, { backgroundColor: color.gold, width: `${Math.min(100, (state.step_index / total) * 100)}%` }]} />
          </View>
          <Label muted size={11}>{state.step_index}/{item.steps.length}</Label>
        </View>
      </View>
    </View>

    <View accessibilityLiveRegion="polite" style={styles.thread}>
      <Label muted size={11} style={styles.dayLine}>{sample ? "Sample conversation" : t("Your replies are saved as you go")}</Label>
      {state.answers.map((entry) => {
        const promptText = fill(item.steps.find((part) => part.id === entry.step_id)?.prompt ?? "");
        const word = bankWord(entry.value);
        return <View key={entry.step_id} style={styles.pair}>
          {!!promptText && <HostBubble language={language} item={item} text={promptText} />}
          <View style={[styles.mine, { backgroundColor: userInk }]}>
            <WordText size={19} style={{ color: "#f8faf7" }}>{entry.text}</WordText>
            {word && <Label size={12} style={{ color: "#cfe0d4" }}>{meaningLine(word.meaning, word.amharic)}</Label>}
            <View style={[row, styles.saved]}><Icon name="check" size={11} tint="#e9a033" /><Label size={10} style={{ color: "#cfe0d4" }}>{t("Saved")}</Label></View>
          </View>
        </View>;
      })}
      <Rise key={`${state.step_index}-${state.completed}`} order={0}>
        <HostBubble language={language} item={item} text={step ? fill(step.prompt) : t("A little conversation, a new connection.")} current />
      </Rise>
      {feedback && <View accessibilityRole="alert" style={[styles.nudge, { backgroundColor: color.tint, borderColor: color.gold }]}>
        <Label size={13}>{feedback}</Label>
        <Label muted size={11}>{t("Mistakes are part of learning. Try again.")}</Label>
      </View>}
    </View>

    {!!error && <Problem error={error} />}

    {state.completed ? <Rise order={1}>
      <View style={[styles.done, { backgroundColor: color.panel, borderColor: color.line }]}>
        <DoneMark />
        <Text accessibilityRole="header" style={[styles.doneTitle, { color: color.ink }]}>{t("Conversation saved")}</Text>
        <Label muted size={13} style={styles.center}>{t("You talked with {name} using your own words. The next door may be open now.", { name: host.name })}</Label>
        <Button title={t("Back to the village")} primary icon="arrow" onPress={onLeave} style={styles.wide} />
      </View>
    </Rise> : step?.kind === "name" ? <NameComposer key={state.step_index} language={language} pending={pending} onSend={onName} />
      : step ? <WordComposer key={state.step_index} item={item} stepAccepts={step.accepts} bank={bank} pending={pending} onSend={onWord} hintOpen={!!feedback} /> : null}
  </View>;
}

function HostBubble({ language, item, text, current }: { language: LearningLanguage; item: QuestItem; text: string; current?: boolean }) {
  const color = usePalette();
  return <View style={[row, styles.hostRow]}>
    {current ? <CharacterAvatar size={30} language={language} questId={item.id} cast={item.character} background={color.tint} />
      : <View style={styles.miniAvatar} />}
    <View style={[styles.theirs, { backgroundColor: current ? color.panel : color.tint, borderColor: current ? color.line : "transparent" }]}>
      <Label size={15}>{text}</Label>
    </View>
  </View>;
}

function NameComposer({ language, pending, onSend }: { language: LearningLanguage; pending: boolean; onSend: (name: string) => void }) {
  const color = usePalette();
  const [name, setName] = useState("");
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [family, setFamily] = useState(fidelFamilies[16]);
  const [focused, setFocused] = useState(false);
  const ready = !!name.trim() && !pending;
  const insert = (letter: string) => {
    const value = name.slice(0, selection.start) + letter + name.slice(selection.end);
    if (Array.from(value).length > 40) return;
    const position = selection.start + letter.length;
    setName(value);
    setSelection({ start: position, end: position });
  };
  const send = () => { if (ready) onSend(name.trim()); };

  return <View style={[styles.composer, { backgroundColor: color.panel, borderColor: color.line }]}>
    <Text style={[styles.kicker, { color: color.muted }]}>{language === "om" ? t("YOUR NAME IN QUBEE") : t("YOUR NAME IN FIDEL")}</Text>
    <View style={[row, styles.inputRow]}>
      <TextInput accessibilityLabel={t("Your name")} value={name} onChangeText={setName} maxLength={40} autoCorrect={false}
        editable={!pending} placeholder={t("Type your name")} placeholderTextColor={color.muted} returnKeyType="send" onSubmitEditing={send}
        selection={selection} onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[styles.input, { borderColor: focused ? color.gold : color.line, color: color.ink, backgroundColor: color.paper,
          fontFamily: /[ሀ-፿]/.test(name) ? "Ethiopic" : "Manrope" }]} />
      <Press label={t("Send reply")} disabled={!ready} onPress={send}
        style={[styles.sendButton, { backgroundColor: ready ? color.gold : color.tint }]}>
        <Icon name="arrow" size={19} tint={ready ? color.goldInk : color.muted} />
      </Press>
    </View>
    <Label muted size={12}>{t("Your own spelling is welcome.")}</Label>
    {language !== "om" && <>
      <Press label={keyboardOpen ? t("Hide Fidel keyboard") : t("Show Fidel keyboard")} expanded={keyboardOpen} onPress={() => setKeyboardOpen(!keyboardOpen)}
        style={[row, styles.toggle, { borderColor: color.line }]}>
        <WordText size={15} selectable={false}>ሀ</WordText>
        <Label size={13} strong>{keyboardOpen ? t("Hide Fidel keyboard") : t("Fidel keyboard")}</Label>
      </Press>
      {keyboardOpen && <View style={styles.keyboard}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.families}>
          {fidelFamilies.map((entry) => <Press key={entry} selected={entry === family} label={t("Letter family {entry}", { entry })}
            onPress={() => setFamily(entry)} style={[styles.family, { borderColor: entry === family ? color.gold : color.line,
              backgroundColor: entry === family ? color.tint : "transparent" }]}><WordText size={16} selectable={false}>{entry[0]}</WordText></Press>)}
        </ScrollView>
        <View style={[row, styles.letters]}>{Array.from(family).map((letter) => <Press key={letter} label={t("Insert {letter}", { letter })} onPress={() => insert(letter)}
          style={[styles.letter, { backgroundColor: color.paper, borderColor: color.line }]}>
          <WordText size={20} selectable={false}>{letter}</WordText></Press>)}</View>
        <View style={[row, styles.letters]}>
          <Press label={t("Insert a space")} onPress={() => insert(" ")} style={[styles.letter, styles.space, { backgroundColor: color.paper, borderColor: color.line }]}><Label size={12} muted>{t("space")}</Label></Press>
        </View>
      </View>}
    </>}
  </View>;
}

function WordComposer({ item, stepAccepts, bank, pending, onSend, hintOpen }: {
  item: QuestItem; stepAccepts: string[]; bank: QuestBankWord[]; pending: boolean; onSend: (wordId: string) => void; hintOpen: boolean;
}) {
  const color = usePalette();
  const [limit, setLimit] = useState(12);
  const [showHint, setHint] = useState(hintOpen);
  useEffect(() => { if (hintOpen) setHint(true); }, [hintOpen]);
  const needed = item.required.filter((term) => stepAccepts.includes(term.key));

  return <View style={[styles.composer, { backgroundColor: color.panel, borderColor: color.line }]}>
    <View style={[row, styles.composerHead]}>
      <Text style={[styles.kicker, styles.grow, { color: color.muted }]}>{t("REPLY WITH A WORD · {count} IN YOUR POUCH", { count: bank.length })}</Text>
      {needed.length > 0 && <Press label={showHint ? t("Hide hint") : t("Show a hint")} expanded={showHint} onPress={() => setHint(!showHint)}
        style={[row, styles.hintChip, { borderColor: showHint ? color.gold : color.line }]}>
        <Icon name="help" size={13} />
        <Label size={12} strong>{t("Hint")}</Label>
      </Press>}
    </View>
    {showHint && needed.length > 0 && <View style={[styles.hint, { backgroundColor: color.tint }]}>
      {needed.map((term) => <View key={term.key} style={[row, styles.hintRow]}>
        <WordText size={16}>{term.text}</WordText>
        <Label muted size={12} style={styles.grow}>{meaningLine(term.english, term.amharic)}</Label>
      </View>)}
    </View>}
    {bank.length ? <View style={styles.words}>
      {bank.slice(0, limit).map((word) => <Press key={word.id} label={t("Reply {text}, {meaning}", { text: word.text, meaning: orderedMeanings(word.meaning, word.amharic)[0] })} disabled={pending} onPress={() => onSend(word.id)}
        style={[styles.word, { backgroundColor: color.paper, borderColor: color.line }]}>
        <WordText size={17} selectable={false}>{word.text}</WordText>
        <Label muted size={11} numberOfLines={1}>{meaningLine(word.meaning, word.amharic)}</Label>
      </Press>)}
    </View> : <Label muted size={13}>{t("Learn a few words first to fill your pouch.")}</Label>}
    {bank.length > limit && <Button title={t("More words")} kind="quiet" onPress={() => setLimit(limit + 12)} />}
    {pending && <Label muted size={12}>{t("Sending your reply…")}</Label>}
  </View>;
}

const styles = StyleSheet.create({
  page: { gap: 14 },
  header: { gap: 12, padding: 12, borderRadius: 18, borderWidth: 1 },
  headerText: { flex: 1, gap: 1 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  hostName: { fontFamily: "Merriweather", fontSize: 19, lineHeight: 26, letterSpacing: -0.3 },
  progressRow: { gap: 8, marginTop: 3 },
  track: { flex: 1, height: 5, borderRadius: 3, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3 },
  thread: { gap: 10 },
  dayLine: { alignSelf: "center", marginBottom: 2 },
  pair: { gap: 8 },
  hostRow: { alignItems: "flex-end", gap: 7, maxWidth: "88%" },
  miniAvatar: { width: 30, height: 30 },
  theirs: { flexShrink: 1, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderBottomLeftRadius: 6, borderWidth: 1 },
  mine: { alignSelf: "flex-end", maxWidth: "80%", paddingHorizontal: 14, paddingTop: 8, paddingBottom: 7, borderRadius: 18, borderBottomRightRadius: 6, gap: 1 },
  saved: { gap: 4, alignSelf: "flex-end", marginTop: 2 },
  nudge: { marginLeft: 37, padding: 12, borderRadius: 16, borderWidth: 1, gap: 2 },
  composer: { padding: 14, borderRadius: 20, borderWidth: 1, gap: 10 },
  composerHead: { gap: 8 },
  grow: { flex: 1 },
  inputRow: { gap: 8 },
  input: { flex: 1, minHeight: 50, borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, fontSize: 18 },
  sendButton: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  toggle: { alignSelf: "flex-start", gap: 8, minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1 },
  keyboard: { gap: 8 },
  families: { gap: 6 },
  family: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 12 },
  letters: { gap: 5 },
  letter: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 12 },
  space: { flex: 0, paddingHorizontal: 30 },
  hintChip: { gap: 5, minHeight: 34, paddingHorizontal: 11, borderRadius: 17, borderWidth: 1 },
  hint: { padding: 12, borderRadius: 14, gap: 6 },
  hintRow: { gap: 10 },
  words: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  word: { flexGrow: 1, flexBasis: "45%", minHeight: 58, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, justifyContent: "center" },
  done: { alignItems: "center", gap: 8, padding: 20, borderRadius: 22, borderWidth: 1 },
  doneTitle: { fontFamily: "Merriweather", fontSize: 22, lineHeight: 30, marginTop: 4 },
  center: { textAlign: "center" },
  wide: { alignSelf: "stretch", marginTop: 6 },
});
