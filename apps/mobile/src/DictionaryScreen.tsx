import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useState, type ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { languageLabel, type LearningLanguage } from "@/lib/languages";
import type { VocabularyStateUpdate } from "@/lib/api/vocabulary";
import type { DictionaryWord, WordCategory } from "@/lib/api/words";
import { topicLabel } from "../../web/src/components/homepage-ui/labels";
import { dictionaryMeanings, dictionaryTopics, selectDictionaryWords, type DictionaryStates } from "./dictionary-state";
import { Button, grow, Icon, IconButton, Label, Loading, Press, Problem, row, Teacher, usePalette, WordText } from "./ui";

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
      setAudioError(`Couldn’t play ${word.text}. Try listening again.`);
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
  const message = saveError?.message ?? audioError;

  const topicOptions = dictionaryTopics(categories, topic);
  const chip = (key: string, label: string, selected: boolean, onPress: () => void, icon?: ReactNode) =>
    <Press key={key} label={label} selected={selected} onPress={onPress}
      style={[row, styles.chip, { backgroundColor: selected ? color.ink : color.panel, borderColor: selected ? color.ink : color.line }]}>
      {icon}<Label size={13} strong={selected} style={{ color: selected ? color.paper : color.ink }}>{label}</Label>
    </Press>;

  return <View style={styles.page}>
    <View style={{ gap: 2 }}>
      <Text accessibilityRole="header" style={[styles.pageTitle, { color: color.ink }]}>Dictionary</Text>
      <Label size={13} muted>{languageLabel(language)} · English and Amharic meanings</Label>
    </View>

    <View style={{ gap: 10 }}>
      {questWords && <View style={{ gap: 8 }}>
        <Label strong size={14}>Missing words for this conversation</Label>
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
        <TextInput accessibilityLabel="Search dictionary" placeholder="Search a word or meaning" value={query}
          onChangeText={changeQuery} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
          returnKeyType="search" autoCapitalize="none" placeholderTextColor={color.muted}
          style={[grow, { minHeight: 50, color: color.ink, fontFamily: "Manrope", fontSize: 15 }]} />
        {!!query && <IconButton name="close" label="Clear search" onPress={() => changeQuery("")} />}
      </View>
      {/* Topics as a row of chips: one tap to filter, instead of a dropdown form. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        accessibilityLabel="Filter words" contentContainerStyle={[row, { gap: 8, paddingRight: 8 }]}>
        {chip("favorites", "Favorites", favoritesOnly, () => { setFavoritesOnly(!favoritesOnly); setExpandedWord(undefined); },
          <Icon name={favoritesOnly ? "heartFilled" : "heart"} size={14} tint={favoritesOnly ? color.gold : color.ink} />)}
        {chip("all", "All topics", !topic, () => changeTopic())}
        {topicOptions.map((option) => chip(option.name, `${topicLabel(option.name)}${option.word_count === undefined ? "" : ` · ${option.word_count}`}`,
          topic === option.name, () => changeTopic(topic === option.name ? undefined : option.name)))}
      </ScrollView>
    </View>
    {message && <View accessibilityRole="alert"><Label style={{ color: color.error }}>{message}</Label></View>}
    {loading ? <Loading label="Loading your vocabulary" /> : loadError ? <Problem error={loadError} retry={onRetry} /> :
      <View style={{ gap: 18 }}>
        <View style={{ gap: 8 }}>
          <View style={[row, { paddingHorizontal: 4 }]}>
            <Text style={[styles.kicker, { color: color.muted, flex: 1 }]}>{favoritesOnly ? "YOUR FAVORITES" : topic ? topicLabel(topic).toUpperCase() : "EXPLORE WORDS"}</Text>
            <View accessibilityLiveRegion="polite"><Label muted size={12}>
              {favoritesOnly ? `${visible.length} saved` : `${visible.length} of ${total}`}
            </Label></View>
          </View>
          {visible.length ? <View style={[styles.list, { backgroundColor: color.panel }, border]}>
            {visible.map((word, index) => <WordRow key={word.id} word={word} wide={wide} last={index === visible.length - 1}
              state={states.get(word.id)} saving={saving}
              playing={playingWord === word.id && playback.playing} onPlay={() => play(word)}
              onOpen={() => setExpandedWord(word.id)} onFavorite={() => toggleFavorite(word.id)} />)}
          </View> : <View style={[styles.empty, { backgroundColor: color.panel }, border]}>
            <Title>{favoritesOnly ? "No favorites in these words" : "No words found"}</Title>
            <Label size={14} muted>{favoritesOnly ? hasMore ? "Load more words to keep looking, or change your filters." : "Save a word with its heart to find it here." : "Try another word, meaning or topic."}</Label>
            <Button title="Clear filters" style={[styles.action, { alignSelf: "flex-start" }]} onPress={() => {
              changeQuery(""); changeTopic(); setFavoritesOnly(false);
            }} />
          </View>}
          {moreError ? <Problem error={moreError} retry={onLoadMore} /> : hasMore &&
            <Button title="Load more words" busy={loadingMore} onPress={onLoadMore} style={[styles.action, styles.loadMore]} />}
        </View>
      </View>}
    {openWord && <WordDetail key={openWord.id} word={openWord} state={states.get(openWord.id)} saving={saving}
      playing={playingWord === openWord.id && playback.playing} onPlay={() => play(openWord)} onClose={() => setExpandedWord(undefined)}
      onFavorite={() => toggleFavorite(openWord.id)} onSave={(change) => onSave(openWord.id, change)}
      onPractice={() => { setExpandedWord(undefined); onPractice(openWord); }} />}
    <Label muted size={12}>{preview ? "Favorites and word progress in this preview use sample data." : "Favorites and word progress are saved to your account."}</Label>
  </View>;
}

type WordState = ReturnType<DictionaryStates["get"]>;

function WordRow({ word, state, wide, last, saving, playing, onOpen, onFavorite, onPlay }: {
  word: DictionaryWord; state?: WordState; wide: boolean; last?: boolean;
  saving?: boolean; playing: boolean; onOpen: () => void; onFavorite: () => void; onPlay: () => void;
}) {
  const color = usePalette();
  const learned = state?.learning_state === "learned";
  const needsReview = state?.learning_state === "needs_review";
  const available = Boolean(word.audio.available && word.audio.url);
  const { english, amharic } = dictionaryMeanings(word);
  return <View style={[row, { gap: 4 }, !last && { borderBottomWidth: 1, borderColor: color.line }]}>
    <Press label={`Open ${word.text}`} onPress={onOpen} style={[row, grow, styles.entry]}>
      <View style={[grow, { gap: 2 }]}>
        <View style={[row, { gap: 7, flexWrap: "wrap" }]}>
          <WordText size={19} selectable={false}>{word.text}</WordText>
          {(learned || needsReview) && <View style={[styles.status, { backgroundColor: learned ? color.tint : color.gold }]}>
            <Label size={10} strong style={{ color: learned ? color.success : color.goldInk }}>{learned ? "LEARNED" : "REVIEW"}</Label>
          </View>}
        </View>
        <Label size={14} numberOfLines={1}>{english ?? "Translation unavailable"}</Label>
        <WordText size={13} regular selectable={false} style={{ color: color.muted }}>{amharic ?? "Amharic translation unavailable"}</WordText>
        {wide && <Label size={11} muted>{topicLabel(word.category)}</Label>}
      </View>
    </Press>
    <View style={{ alignItems: "center" }}>
      <Heart word={word} favorite={state?.is_favorite ?? false} disabled={saving} onPress={onFavorite} />
      <Press label={available ? `${playing ? "Pause" : "Play"} ${word.text} pronunciation` : `No recording yet for ${word.text}`}
        disabled={!available} onPress={onPlay} style={[styles.round, { backgroundColor: playing ? color.gold : color.tint }]}>
        <Icon name={playing ? "pause" : "volume"} size={17} tint={playing ? color.goldInk : available ? color.ink : color.muted} />
      </Press>
    </View>
  </View>;
}

/** Each word gets its own page, opened over the list like a pushed screen. */
function WordDetail({ word, state, saving, playing, onClose, onPlay, onFavorite, onSave, onPractice }: {
  word: DictionaryWord; state?: WordState; saving?: boolean; playing: boolean;
  onClose: () => void; onPlay: () => void; onFavorite: () => void; onSave: (change: VocabularyStateUpdate) => void; onPractice: () => void;
}) {
  const color = usePalette();
  const insets = useSafeAreaInsets();
  const { english, amharic } = dictionaryMeanings(word);
  const available = Boolean(word.audio.available && word.audio.url);
  const notes = word.translations.filter((item) => item.context_note);
  const others = word.translations.filter((item) => !["en", "am"].includes(item.language_code));
  const learningState = state?.learning_state;
  const statusText = learningState === "learned" ? "Learned" : learningState === "needs_review" ? "In your review list" : learningState ? "Learning" : "Not practised yet";
  const statusColor = learningState === "learned" ? color.success : learningState === "needs_review" ? color.gold : color.muted;
  const card = { backgroundColor: color.panel, borderColor: color.line };
  return <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <View style={[grow, { backgroundColor: color.paper, paddingTop: insets.top }]}>
      <View style={[row, styles.detailBar]}>
        <IconButton name="back" label="Back to Dictionary" onPress={onClose} />
        <View style={grow} />
        <Heart word={word} favorite={state?.is_favorite ?? false} disabled={saving} onPress={onFavorite} />
      </View>
      <ScrollView contentContainerStyle={[styles.detailBody, { paddingBottom: 24 }]}>
        <Text style={[styles.kicker, { color: color.muted }]}>{topicLabel(word.category).toUpperCase()} · {topicLabel(word.difficulty).toUpperCase()}</Text>
        <View style={[row, { alignItems: "center", gap: 14 }]}>
          <View style={grow}>
            <WordText size={38} style={{ fontFamily: /[ሀ-፿]/.test(word.text) ? "Ethiopic" : "Merriweather" }}>{word.text}</WordText>
            {!!word.transliteration && <Label muted size={14}>{word.transliteration}</Label>}
          </View>
          <Press label={available ? `${playing ? "Pause" : "Listen to"} ${word.text}` : `No recording yet for ${word.text}`} disabled={!available} onPress={onPlay}
            style={[styles.bigListen, { backgroundColor: available ? color.gold : color.tint }]}>
            <Icon name={playing ? "pause" : "volume"} size={26} tint={available ? color.goldInk : color.muted} />
          </Press>
        </View>
        {!available && <Label muted size={12}>No approved recording yet.</Label>}
        <View style={{ gap: 2 }}>
          <Label size={22} strong>{english ?? "Translation unavailable"}</Label>
          <WordText size={17} regular style={{ color: color.muted }}>{amharic ?? "Amharic translation unavailable"}</WordText>
        </View>

        {notes.length > 0 && <View style={[styles.detailCard, { backgroundColor: color.tint, borderColor: color.tint }]}>
          <Text style={[styles.kicker, { color: color.muted }]}>IN CONTEXT</Text>
          {notes.map((item, index) => <View key={`${item.language_code}-${index}`} style={[{ gap: 2, paddingVertical: 8 }, index > 0 && { borderTopWidth: 1, borderColor: color.line }]}>
            <WordText size={15} regular>{item.context_note!}</WordText>
            <Label muted size={12}>{item.language_code === "en" ? "English note" : item.language_code === "am" ? "Amharic note" : languageLabel(item.language_code)}</Label>
          </View>)}
        </View>}

        {others.length > 0 && <View style={[styles.detailCard, card]}>
          <Text style={[styles.kicker, { color: color.muted }]}>ALSO SAID AS</Text>
          {others.map((item, index) => <View key={`${item.language_code}-${index}`} style={[row, { minHeight: 36 }]}>
            <Label muted size={14} style={grow}>{languageLabel(item.language_code)}</Label>
            <WordText size={15}>{item.meaning}</WordText>
          </View>)}
        </View>}

        <View style={[row, { gap: 8 }]}>
          <View style={[styles.dot, { backgroundColor: statusColor }]} />
          <Label size={13} style={grow}>{statusText}</Label>
          {learningState !== "needs_review" && <Press label="Add to review" disabled={saving} onPress={() => onSave({ learning_state: "needs_review" })}
            style={{ minHeight: 44, justifyContent: "center" }}>
            <Label size={13} strong style={{ textDecorationLine: "underline" }}>Add to review</Label>
          </Press>}
        </View>
      </ScrollView>
      <View style={[styles.detailFoot, { paddingBottom: 14 + insets.bottom, borderColor: color.line, backgroundColor: color.paper }]}>
        <Button title="Practice this word" kind="gold" disabled={saving} onPress={onPractice} style={styles.practice} />
      </View>
    </View>
  </Modal>;
}

function Meanings({ word, compact, sideBySide, growInRow }: { word: DictionaryWord; compact?: boolean; sideBySide?: boolean; growInRow?: boolean }) {
  const { english, amharic } = dictionaryMeanings(word);
  return <View style={[{ gap: compact ? 5 : 12 }, growInRow && grow, sideBySide && { flexDirection: "row" }]}>
    {[["English", english], ["Amharic", amharic]].map(([language, meaning]) => <View key={language}
      style={[{ gap: 4 }, compact && styles.translationLine, sideBySide && grow]}>
      <Label size={compact ? 11 : 12} muted style={compact && { width: 50 }}>{language}</Label>
      <WordText size={compact ? 13 : 14} regular selectable={!compact} style={compact && grow}>{meaning ?? "Translation unavailable"}</WordText>
    </View>)}
  </View>;
}

function Heart({ word, favorite, disabled, onPress }: { word: DictionaryWord; favorite: boolean; disabled?: boolean; onPress: () => void }) {
  const color = usePalette();
  return <Press label={favorite ? `Remove ${word.text} from favorites` : `Add ${word.text} to favorites`} selected={favorite}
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
  page: { gap: 18 },
  pageTitle: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  field: { minHeight: 52, borderWidth: 1.5, borderRadius: 16, paddingLeft: 14, paddingRight: 6 },
  chip: { minHeight: 38, borderRadius: 19, borderWidth: 1, paddingHorizontal: 14, gap: 6, justifyContent: "center" },
  list: { borderWidth: 1, borderRadius: 18, paddingLeft: 16, paddingRight: 6, overflow: "hidden" },
  status: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 6 },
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
  entry: { minHeight: 84, paddingVertical: 12, gap: 10 },
  translationLine: { flexDirection: "row", alignItems: "baseline" },
  detail: { padding: 14, gap: 12, borderRadius: 14, marginBottom: 12, marginRight: 10 },
  action: { borderRadius: 12, minHeight: 44 },
  flexAction: { flexGrow: 1 },
  loadMore: { alignSelf: "center", marginTop: 24 },
  empty: { padding: 20, borderWidth: 1, borderRadius: 18, gap: 14 },
  feature: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  recall: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
});
