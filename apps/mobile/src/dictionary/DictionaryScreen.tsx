import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useState, type ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { languageLabel, type LearningLanguage } from "@/lib/languages";
import type { VocabularyStateUpdate } from "@/lib/api/vocabulary";
import type { DictionaryWord, WordCategory } from "@/lib/api/words";
import { topicLabel } from "../../../web/src/components/homepage-ui/labels";
import { ListenButton, Meanings as LessonMeanings } from "../lesson/LessonViews";
import { dictionaryMeanings, dictionaryTopics, selectDictionaryWords, type DictionaryStates } from "./dictionary-state";
import { Button, grow, Icon, IconButton, Label, Loading, Press, Problem, row, Teacher, usePalette, WordText, Text } from "../ui";
import { topicText, wordCount, orderedMeanings } from "../i18n/labels";
import { errorText, t, currentLanguage } from "../i18n/translate";

type Props = {
  language: LearningLanguage;
  words: DictionaryWord[];
  states: DictionaryStates;
  categories: WordCategory[];
  query: string;
  questWords?: string[];
  topic?: string;
  total: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  loading?: boolean;
  loadError?: Error | null;
  moreError?: Error | null;
  saveError?: Error | null;
  saving?: boolean;
  preview?: boolean;
  onQueryChange: (query: string) => void;
  onTopicChange: (topic?: string) => void;
  onSave: (id: string, change: VocabularyStateUpdate) => void;
  onPractice: (word: DictionaryWord) => void;
  onLoadMore: () => void;
  onRetry?: () => void;
};

export function DictionaryScreen({ language, words, states, categories, query, questWords, topic, total, hasMore, loadingMore,
  loading, loadError, moreError, saveError, saving, preview, onQueryChange, onTopicChange, onSave, onPractice, onLoadMore, onRetry }: Props) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const wide = width > 860;
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [expandedWord, setExpandedWord] = useState<string>();
  const [playingWord, setPlayingWord] = useState<string>();
  const [audioError, setAudioError] = useState<string>();
  const [searchFocused, setSearchFocused] = useState(false);
  const player = useAudioPlayer(null);
  const playback = useAudioPlayerStatus(player);
  const { visible } = selectDictionaryWords(words, states, favoritesOnly, query, topic);
  const recordings = visible.filter((word) => word.audio.available && word.audio.url).length;
  const openWord = expandedWord ? words.find((word) => word.id === expandedWord) : undefined;

  function play(word: DictionaryWord) {
    if (!word.audio.available || !word.audio.url) return;
    setAudioError(undefined);
    try {
      player.pause();
      if (playingWord === word.id && playback.playing) return;
      player.replace(word.audio.url);
      player.play();
      setPlayingWord(word.id);
    } catch {
      setPlayingWord(undefined);
      setAudioError(t("Couldn’t play {text}. Try listening again.", { text: word.text }));
    }
  }

  function changeQuery(value: string) {
    setExpandedWord(undefined);
    onQueryChange(value);
  }

  function changeTopic(value?: string) {
    setExpandedWord(undefined);
    onTopicChange(value);
  }

  const toggleFavorite = (id: string) => onSave(id, { is_favorite: !states.get(id)?.is_favorite });
  const border = { borderColor: color.line };
  const message = saveError ? errorText(saveError, "Unable to save your answer.") : audioError;

  const topicOptions = dictionaryTopics(categories, topic);
  const chip = (key: string, label: string, selected: boolean, onPress: () => void, icon?: ReactNode, count?: number) =>
    <Press key={key} label={count === undefined ? label : `${label}, ${wordCount(count)}`} selected={selected} onPress={onPress}
      style={[row, styles.chip, { backgroundColor: selected ? color.ink : color.tint, borderColor: selected ? color.ink : color.tint }]}>
      {icon}<Label size={13} strong style={{ color: selected ? color.paper : color.ink }}>{label}</Label>
      {count !== undefined && <Label size={11} strong style={{ color: selected ? color.gold : color.muted }}>{count}</Label>}
    </Press>;

  const heading = favoritesOnly ? t("SAVED WORDS") : query.trim() ? t("SEARCH RESULTS") : topic ? topicText(topicLabel(topic)).toUpperCase() : t("ALL WORDS");

  return <View style={styles.page}>
    <View style={[row, { alignItems: "flex-end", gap: 12 }]}>
      <View style={[grow, { gap: 2 }]}>
        <Text accessibilityRole="header" style={[styles.pageTitle, { color: color.ink }]}>{t("Dictionary")}</Text>
        <Label size={13} muted>{`${languageLabel(language)} · English · አማርኛ`}</Label>
      </View>
      <Press label={favoritesOnly ? t("Show all words") : t("Show saved words")} selected={favoritesOnly}
        onPress={() => { setFavoritesOnly(!favoritesOnly); setExpandedWord(undefined); }}
        style={[row, styles.savedToggle, { backgroundColor: favoritesOnly ? color.ink : color.panel, borderColor: favoritesOnly ? color.ink : color.line }]}>
        <Icon name={favoritesOnly ? "heartFilled" : "heart"} size={15} tint={favoritesOnly ? color.gold : color.ink} />
        {width >= 360 && <Label size={13} strong style={{ color: favoritesOnly ? color.paper : color.ink }}>{t("Saved")}</Label>}
      </Press>
    </View>

    <View style={{ gap: 12 }}>
      {questWords && <View style={{ gap: 8 }}>
        <Label strong size={14}>{t("Missing words for this conversation")}</Label>
        <View style={[row, { flexWrap: "wrap", gap: 8 }]}>
          {questWords.map((word) => chip(word, word, query === word, () => {
            setFavoritesOnly(false);
            changeTopic();
            changeQuery(word);
          }))}
        </View>
      </View>}
      <View style={[row, styles.field, { borderColor: searchFocused ? color.gold : color.line, backgroundColor: color.panel }]}>
        <Icon name="search" size={19} tint={color.muted} />
        <TextInput accessibilityLabel={t("Search dictionary")} placeholder={t("Search in any language")} value={query}
          onChangeText={changeQuery} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
          returnKeyType="search" autoCapitalize="none" placeholderTextColor={color.muted}
          style={[grow, { minHeight: 50, color: color.ink, fontFamily: "Manrope", fontSize: 15 }]} />
        {!!query && <IconButton name="close" label={t("Clear search")} onPress={() => changeQuery("")} />}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        accessibilityLabel={t("Filter by topic")} contentContainerStyle={[row, { gap: 6, paddingRight: 8 }]}>
        {chip("all", t("All"), !topic, () => changeTopic())}
        {topicOptions.map((option) => chip(option.name, topicText(topicLabel(option.name)), topic === option.name,
          () => changeTopic(topic === option.name ? undefined : option.name), undefined, option.word_count))}
      </ScrollView>
    </View>

    {message && <View accessibilityRole="alert"><Label style={{ color: color.error }}>{message}</Label></View>}
    {loading ? <Loading label={t("Loading your vocabulary")} /> : loadError ? <Problem error={loadError} retry={onRetry} /> : <>

      <View style={{ gap: 8 }}>
        <View style={[row, { paddingHorizontal: 4, justifyContent: "space-between" }]}>
          <Text accessibilityRole="header" style={[styles.kicker, { color: color.muted }]}>{heading}</Text>
          <View accessibilityLiveRegion="polite"><Label muted size={12}>
            {favoritesOnly ? t("{count} saved", { count: visible.length }) : t("{count} of {total}", { count: visible.length, total })}
          </Label></View>
        </View>
        {visible.length ? <View style={[styles.list, { backgroundColor: color.panel }, border]}>
          {visible.map((word, index) => <WordRow key={word.id} word={word} wide={wide} audioSlot={recordings > 0} first={index === 0} state={states.get(word.id)} saving={saving}
            playing={playingWord === word.id && playback.playing} onPlay={() => play(word)}
            onOpen={() => setExpandedWord(word.id)} onFavorite={() => toggleFavorite(word.id)} />)}
          {moreError ? <View style={{ paddingVertical: 10 }}><Problem error={moreError} retry={onLoadMore} /></View> : hasMore &&
            <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line }}>
              <Button title={t("Show more words")} kind="quiet" icon="chevron" busy={loadingMore} onPress={onLoadMore} style={styles.more} />
            </View>}
        </View> : <View style={[styles.empty, { backgroundColor: color.panel }, border]}>
          <Title>{favoritesOnly ? t("No saved words here yet") : t("No words found")}</Title>
          <Label size={14} muted>{favoritesOnly ? hasMore ? t("Load more words to keep looking, or change your filters.") : t("Tap the heart on any word to save it here.") : t("Try another word, meaning or topic.")}</Label>
          <Button title={t("Clear filters")} style={[styles.action, { alignSelf: "flex-start" }]} onPress={() => {
            changeQuery(""); changeTopic(); setFavoritesOnly(false);
          }} />
        </View>}
        {recordings < visible.length && <Label muted size={12} style={{ paddingHorizontal: 4 }}>
          {recordings ? t("Words without a speaker button have no recording yet.") : t("No recordings yet for these words.")}
        </Label>}
      </View>
    </>}
    {openWord && <WordDetail key={openWord.id} word={openWord} state={states.get(openWord.id)} saving={saving}
      playing={playingWord === openWord.id && playback.playing} onPlay={() => play(openWord)} onClose={() => setExpandedWord(undefined)}
      onFavorite={() => toggleFavorite(openWord.id)} onSave={(change) => onSave(openWord.id, change)}
      onPractice={() => { setExpandedWord(undefined); onPractice(openWord); }} />}
    <Label muted size={12}>{preview ? "Favorites and word progress in this preview use sample data." : t("Favorites and word progress are saved to your account.")}</Label>
  </View>;
}

type WordState = ReturnType<DictionaryStates["get"]>;

function WordRow({ word, state, wide, audioSlot, first, saving, playing, onOpen, onFavorite, onPlay }: {
  word: DictionaryWord; state?: WordState; wide: boolean; audioSlot?: boolean; first?: boolean;
  saving?: boolean; playing: boolean; onOpen: () => void; onFavorite: () => void; onPlay: () => void;
}) {
  const color = usePalette();
  const learned = state?.learning_state === "learned";
  const needsReview = state?.learning_state === "needs_review";
  const fontFamily = /[\u1200-\u137f]/.test(word.text) ? "Ethiopic" : "Merriweather";
  const available = Boolean(word.audio.available && word.audio.url);
  const { english, amharic } = dictionaryMeanings(word);
  const [main, second] = orderedMeanings(english ?? t("Translation unavailable"), amharic);
  const status = learned ? t("Learned") : needsReview ? t("To review") : undefined;
  return <View style={[row, { gap: 4 }, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line }]}>
    <Press label={`${t("Open {text}", { text: word.text })}${status ? `, ${status}` : ""}`} onPress={onOpen} style={[row, grow, styles.entry]}>
      <View style={[styles.wordCol, { gap: 3 }]}>
        <WordText size={word.text.length > 11 ? 15 : word.text.length > 8 ? 16 : 18} selectable={false} style={{ fontFamily }}>{word.text}</WordText>
        {(status || wide) && <View style={[row, { gap: 5 }]}>
          {status && <View style={[styles.statusDot, { backgroundColor: learned ? color.success : color.gold }]} />}
          <Label size={11} muted>{[status, wide ? topicText(topicLabel(word.category)) : undefined].filter(Boolean).join(" · ")}</Label>
        </View>}
      </View>
      <View style={styles.meaningCol}>
        <Label size={14} numberOfLines={2}>{main}</Label>
        <WordText size={13} regular selectable={false} style={{ color: color.muted }}>{second ?? t("Amharic unavailable")}</WordText>
      </View>
    </Press>
    {available && <Press label={playing ? t("Pause {text} pronunciation", { text: word.text }) : t("Play {text} pronunciation", { text: word.text })}
      onPress={onPlay} style={[styles.round, { backgroundColor: playing ? color.gold : color.tint }]}>
      <Icon name={playing ? "pause" : "volume"} size={15} tint={playing ? color.goldInk : color.ink} />
    </Press>}
    {!available && audioSlot && <View style={styles.round} />}
    <Heart word={word} favorite={state?.is_favorite ?? false} disabled={saving} onPress={onFavorite} />
  </View>;
}
/** Each word gets its own page, opened over the list like a pushed screen. */
export function WordDetail({ word, state, saving, playing, onClose, onPlay, onFavorite, onSave, onPractice }: {
  word: DictionaryWord; state?: WordState; saving?: boolean; playing: boolean;
  onClose: () => void; onPlay: () => void; onFavorite: () => void; onSave: (change: VocabularyStateUpdate) => void; onPractice: () => void;
}) {
  const color = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { english, amharic } = dictionaryMeanings(word);
  const available = Boolean(word.audio.available && word.audio.url);
  const notes = word.translations.filter((item) => item.context_note);
  const others = word.translations.filter((item) => !["en", "am"].includes(item.language_code));
  const learningState = state?.learning_state;
  const statusText = learningState === "learned" ? t("Learned") : learningState === "needs_review" ? t("In your review list") : learningState ? t("Learning") : t("Not practised yet");
  const statusColor = learningState === "learned" ? color.success : learningState === "needs_review" ? color.gold : color.muted;
  const face = color.dark ? { base: "#252422", line: "#47423a", ink: "#fff5e5", muted: "#cdc3b4" } : { base: "#ffffff", line: "#e3e7e4", ink: "#22302a", muted: "#6b7570" };
  const long = word.text.length > 14 || width < 360;
  const card = [styles.detailCard, { backgroundColor: color.panel, borderColor: color.line }];
  return <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <View style={[grow, { backgroundColor: color.paper, paddingTop: insets.top }]}>
      <View style={[row, styles.detailBar]}>
        <IconButton name="back" label={t("Back to Dictionary")} onPress={onClose} />
        <Label size={13} muted style={[grow, { textAlign: "center" }]}>{t("Dictionary")}</Label>
        <Heart word={word} favorite={state?.is_favorite ?? false} disabled={saving} onPress={onFavorite} />
      </View>
      <ScrollView contentContainerStyle={[styles.detailBody, { paddingBottom: 24 }]}>
        <View style={[styles.face, { backgroundColor: face.base, borderColor: face.line }]}>
          <Text style={[styles.kicker, { color: face.muted, textAlign: "center" }]}>{topicText(topicLabel(word.category)).toUpperCase()} · {topicText(topicLabel(word.difficulty)).toUpperCase()}</Text>
          <View style={{ alignItems: "center", gap: 6, paddingVertical: 10 }}>
            <WordText size={long ? 34 : 44} style={{ color: face.ink, textAlign: "center", letterSpacing: -0.6, lineHeight: Math.round((long ? 34 : 44) * 1.3),
              fontFamily: /[\u1200-\u137f]/.test(word.text) ? "Ethiopic" : "Merriweather" }}>{word.text}</WordText>
            {!!word.transliteration && word.transliteration !== word.text && <Label size={15} style={{ color: face.muted }}>{word.transliteration}</Label>}
          </View>
          <View style={{ alignItems: "center" }}>
            {available ? <ListenButton title={playing ? t("Pause") : t("Listen")} playing={playing} onPress={onPlay} />
              : <View style={[styles.noAudio, { borderColor: face.line }]}><Label size={12} style={{ color: face.muted }}>{t("No recording yet")}</Label></View>}
          </View>
          <View accessible={false} style={[row, { gap: 10, marginVertical: 4 }]}>
            <View style={[grow, { height: 1, backgroundColor: face.line }]} />
            <View style={[styles.diamond, { backgroundColor: color.gold, marginLeft: 0 }]} />
            <View style={[grow, { height: 1, backgroundColor: face.line }]} />
          </View>
          <LessonMeanings meaning={english ?? t("Translation unavailable")} amharic={amharic ?? null} order="prompt" />
        </View>

        <View style={[row, card, { paddingVertical: 10, flexWrap: "wrap" }]}>
          <View style={[styles.dot, { backgroundColor: statusColor }]} />
          <View style={[grow, { minWidth: 110 }]}>
            <Text style={[styles.kicker, { color: color.muted }]}>{t("PROGRESS")}</Text>
            <Label size={14} strong>{statusText}</Label>
          </View>
          {learningState !== "needs_review" && <Press label={t("Add to review")} disabled={saving} onPress={() => onSave({ learning_state: "needs_review" })}
            style={[row, styles.addReview, { borderColor: color.line }]}>
            <Icon name="review" size={14} tint={color.ink} />
            <Label size={13} strong>{t("Add to review")}</Label>
          </Press>}
        </View>

        {notes.length > 0 && <View style={card}>
          <Text style={[styles.kicker, { color: color.muted }]}>{t("IN CONTEXT")}</Text>
          {notes.map((item, index) => <View key={`${item.language_code}-${index}`} style={[{ gap: 2, paddingVertical: 8 }, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line }]}>
            <WordText size={15} regular>{item.context_note!}</WordText>
            <Label muted size={12}>{item.language_code === "en" ? t("English note") : item.language_code === "am" ? t("Amharic note") : t(languageLabel(item.language_code))}</Label>
          </View>)}
        </View>}

        {others.length > 0 && <View style={card}>
          <Text style={[styles.kicker, { color: color.muted }]}>{t("ALSO SAID AS")}</Text>
          {others.map((item, index) => <View key={`${item.language_code}-${index}`} style={[row, { minHeight: 40 }, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line }]}>
            <Label muted size={14} style={grow}>{t(languageLabel(item.language_code))}</Label>
            <WordText size={15}>{item.meaning}</WordText>
          </View>)}
        </View>}
      </ScrollView>
      <View style={[styles.detailFoot, { paddingBottom: 14 + insets.bottom, borderColor: color.line, backgroundColor: color.paper }]}>
        <Button title={t("Practice this word")} kind="gold" icon="arrow" disabled={saving} onPress={onPractice} style={styles.practice} />
      </View>
    </View>
  </Modal>;
}
function Meanings({ word, compact, sideBySide, growInRow }: { word: DictionaryWord; compact?: boolean; sideBySide?: boolean; growInRow?: boolean }) {
  const { english, amharic } = dictionaryMeanings(word);
  const meanings = [[t("English"), english], [t("Amharic"), amharic]];
  if (amharic && currentLanguage() === "am") meanings.reverse();
  return <View style={[{ gap: compact ? 5 : 12 }, growInRow && grow, sideBySide && { flexDirection: "row" }]}>
    {meanings.map(([language, meaning]) => <View key={language}
      style={[{ gap: 4 }, compact && styles.translationLine, sideBySide && grow]}>
      <Label size={compact ? 11 : 12} muted style={compact && { width: 50 }}>{language}</Label>
      <WordText size={compact ? 13 : 14} regular selectable={!compact} style={compact && grow}>{meaning ?? t("Translation unavailable")}</WordText>
    </View>)}
  </View>;
}

function Heart({ word, favorite, disabled, onPress }: { word: DictionaryWord; favorite: boolean; disabled?: boolean; onPress: () => void }) {
  const color = usePalette();
  return <Press label={favorite ? t("Remove {text} from favorites", { text: word.text }) : t("Add {text} to favorites", { text: word.text })} selected={favorite}
    onPress={onPress} disabled={disabled} style={styles.iconButton}>
    <Icon name={favorite ? "heartFilled" : "heart"} size={18} tint={favorite ? color.gold : color.ink} />
  </Press>;
}

function Chevron({ open = false }: { open?: boolean }) {
  const color = usePalette();
  return <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}><Icon name="chevron" size={16} tint={color.muted} /></View>;
}

function Title({ children }: { children: string }) {
  const color = usePalette();
  return <Text accessibilityRole="header" style={{ fontFamily: "ManropeBold", fontSize: 15, lineHeight: 21, color: color.ink }}>{children}</Text>;
}

const styles = StyleSheet.create({
  face: { borderRadius: 26, borderWidth: 1, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, gap: 12, shadowColor: "#2b1d0a", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  noAudio: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
  addReview: { minHeight: 40, paddingHorizontal: 12, gap: 6, borderRadius: 20, borderWidth: 1 },
  savedToggle: { minHeight: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: 13, gap: 6, borderRadius: 20, borderWidth: 1 },
  wordCol: { flex: 1.1, minWidth: 0 },
  meaningCol: { flex: 1, minWidth: 0, gap: 1 },
  more: { minHeight: 48, borderRadius: 0 },
  page: { gap: 18 },
  pageTitle: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  field: { minHeight: 52, borderWidth: 1.5, borderRadius: 16, paddingLeft: 14, paddingRight: 6 },
  chip: { minHeight: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, gap: 6, justifyContent: "center" },
  list: { borderWidth: 1, borderRadius: 20, paddingLeft: 16, paddingRight: 4, overflow: "hidden" },
  diamond: { width: 7, height: 7, marginLeft: 2, transform: [{ rotate: "45deg" }] },
  letterRow: { gap: 12, paddingTop: 10, paddingRight: 10 },
  letter: { fontSize: 22, lineHeight: 30, minWidth: 18 },
  mark: { width: 3, alignSelf: "stretch", borderRadius: 2, marginVertical: 4 },
  meta: { fontFamily: "ManropeBold", fontSize: 10, letterSpacing: 1.1, paddingTop: 2 },
  status: { borderRadius: 12, paddingHorizontal: 7, paddingVertical: 2, gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  listen: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  detailBar: { minHeight: 52, paddingHorizontal: 8, gap: 4 },
  detailBody: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  bigListen: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  detailCard: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  detailFoot: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 12 },
  practice: { width: "100%", maxWidth: 600, alignSelf: "center", minHeight: 52, borderRadius: 14 },
  modal: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.38)" },
  picker: { width: "100%", maxWidth: 480, alignSelf: "center", borderWidth: 1, borderRadius: 8, padding: 12 },
  filter: { minHeight: 44, borderRadius: 6, paddingHorizontal: 12 },
  iconButton: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 6 },
  entry: { minHeight: 64, paddingVertical: 11, gap: 12 },
  translationLine: { flexDirection: "row", alignItems: "baseline" },
  detail: { padding: 14, gap: 12, borderRadius: 14, marginBottom: 12, marginRight: 10 },
  action: { borderRadius: 12, minHeight: 44 },
  flexAction: { flexGrow: 1 },
  loadMore: { alignSelf: "center", marginTop: 24 },
  empty: { padding: 20, borderWidth: 1, borderRadius: 18, gap: 14 },
  feature: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  recall: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
});
