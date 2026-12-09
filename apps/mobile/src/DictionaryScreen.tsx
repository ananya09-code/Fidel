import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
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

export function DictionaryScreen({ language, words, states, categories, query, topic, total, hasMore, loadingMore,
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
  const { visible, featured } = selectDictionaryWords(words, states, favoritesOnly, query, topic);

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

  return <View style={styles.page}>
    <View style={styles.header}>
      <View style={grow}>
        <Text accessibilityRole="header" style={{ color: color.ink, fontFamily: "Manrope", fontSize: 24, letterSpacing: -0.8 }}>Dictionary</Text>
        <Label size={13} muted style={{ marginTop: 6 }}>A word found. A conversation closer.</Label>
      </View>
      <View style={{ maxWidth: 110, gap: 4 }}>
        <Label size={12} style={styles.alignEnd}>{languageLabel(language)}</Label>
        <Label size={11} muted style={styles.alignEnd}>English + Amharic meanings</Label>
      </View>
    </View>
    <View style={wide ? [row, { gap: 16 }] : { gap: 12 }}>
      <View style={[row, styles.field, wide && grow, { borderColor: searchFocused ? color.ink : color.line, backgroundColor: color.panel }]}>
        <Icon name="search" size={18} tint={color.muted} />
        <TextInput accessibilityLabel="Search dictionary" placeholder="Search a word or meaning" value={query}
          onChangeText={changeQuery} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
          returnKeyType="search" autoCapitalize="none" placeholderTextColor={color.muted}
          style={[grow, { minHeight: 48, color: color.ink, fontFamily: "Manrope", fontSize: 14 }]} />
        {!!query && <IconButton name="close" label="Clear search" onPress={() => changeQuery("")} />}
      </View>
      <TopicSelect categories={categories} topic={topic} onChange={changeTopic} wide={wide} />
    </View>
    {message && <View accessibilityRole="alert"><Label style={{ color: color.error }}>{message}</Label></View>}
    {loading ? <Loading label="Loading your vocabulary" /> : loadError ? <Problem error={loadError} retry={onRetry} /> :
      <View style={wide ? [row, { alignItems: "flex-start", gap: 24 }] : { gap: 24 }}>
        <View style={wide && grow}>
          <View style={[row, { marginBottom: 12 }]}>
            <View style={grow}>
              <Title>{favoritesOnly ? "Your favorites" : "Explore words"}</Title>
              <View accessibilityLiveRegion="polite"><Label muted size={12} style={{ marginTop: 4 }}>
                {favoritesOnly ? `${visible.length} favorites in loaded words` : `${visible.length} of ${total} words`}
              </Label></View>
            </View>
            <Press label="Favorites" selected={favoritesOnly} onPress={() => { setFavoritesOnly(!favoritesOnly); setExpandedWord(undefined); }}
              style={[row, styles.filter, favoritesOnly && { backgroundColor: color.tint }]}>
              <Icon name={favoritesOnly ? "heartFilled" : "heart"} size={16} tint={favoritesOnly ? color.gold : color.ink} />
              <Label size={13}>Favorites</Label>
            </Press>
          </View>
          {visible.length ? <View style={[{ borderTopWidth: 1 }, border]}>
            {visible.map((word) => <WordRow key={word.id} word={word} wide={wide}
              state={states.get(word.id)} open={expandedWord === word.id} saving={saving}
              playing={playingWord === word.id && playback.playing} onPlay={() => play(word)}
              onExpand={() => setExpandedWord(expandedWord === word.id ? undefined : word.id)}
              onFavorite={() => toggleFavorite(word.id)} onSave={(change) => onSave(word.id, change)} onPractice={() => onPractice(word)} />)}
          </View> : <View style={[styles.empty, border]}>
            <Title>{favoritesOnly ? "No favorites in these words" : "No words found"}</Title>
            <Label size={14} muted>{favoritesOnly ? hasMore ? "Load more words to keep looking, or change your filters." : "Save a word with its heart to find it here." : "Try another word, meaning or topic."}</Label>
            <Button title="Clear filters" style={[styles.action, { alignSelf: "flex-start" }]} onPress={() => {
              changeQuery(""); changeTopic(); setFavoritesOnly(false);
            }} />
          </View>}
          {moreError ? <Problem error={moreError} retry={onLoadMore} /> : hasMore &&
            <Button title="Load more words" busy={loadingMore} onPress={onLoadMore} style={[styles.action, styles.loadMore]} />}
        </View>
        {featured && <FeaturedWord key={featured.id} word={featured} wide={wide} favorite={states.get(featured.id)?.is_favorite ?? false}
          saving={saving} playing={playingWord === featured.id && playback.playing} onPlay={() => play(featured)} onFavorite={() => toggleFavorite(featured.id)} />}
      </View>}
    <Label muted size={12}>{preview ? "Favorites and word progress in this preview use sample data." : "Favorites and word progress are saved to your account."}</Label>
  </View>;
}

function TopicSelect({ categories, topic, onChange, wide }: { categories: WordCategory[]; topic?: string; onChange: (value?: string) => void; wide: boolean }) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  const options = [{ name: undefined, word_count: undefined }, ...dictionaryTopics(categories, topic)];
  const current = options.find((option) => option.name === topic) ?? options[0];
  const label = (option: typeof current) => option.name
    ? `${topicLabel(option.name)}${option.word_count === undefined ? "" : ` (${option.word_count})`}` : "All topics";
  return <>
    <Press label={`Topic, ${label(current)}`} expanded={open} onPress={() => setOpen(true)}
      style={[row, styles.field, styles.topic, wide && { width: 280 }, { backgroundColor: color.panel, borderColor: color.line }]}>
      <Label size={12} muted>Topic</Label><Label size={14} style={grow}>{label(current)}</Label><Chevron />
    </Press>
    {open && <Modal visible transparent onRequestClose={() => setOpen(false)}>
      <View style={styles.modal}>
        <View accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)} style={[styles.picker, { backgroundColor: color.panel, borderColor: color.line }]}>
          <View style={[row, { marginBottom: 8 }]}><View style={grow}><Title>Topic</Title></View>
            <IconButton name="close" label="Close topics" onPress={() => setOpen(false)} /></View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 360 }}>
            {options.map((option) => <Press key={option.name ?? "all"} label={label(option)} selected={topic === option.name}
              onPress={() => { setOpen(false); onChange(option.name); }}
              style={[row, styles.filter, topic === option.name && { backgroundColor: color.tint }]}>
              <Label size={14} style={grow}>{label(option)}</Label>{topic === option.name && <Icon name="check" size={16} />}
            </Press>)}
          </ScrollView>
        </View>
      </View>
    </Modal>}
  </>;
}

function WordRow({ word, state, wide, open, saving, playing, onExpand, onFavorite, onPlay, onSave, onPractice }: {
  word: DictionaryWord; state?: ReturnType<DictionaryStates["get"]>; wide: boolean; open: boolean;
  saving?: boolean; playing: boolean; onExpand: () => void; onFavorite: () => void; onPlay: () => void;
  onSave: (change: VocabularyStateUpdate) => void; onPractice: () => void;
}) {
  const color = usePalette();
  const learned = state?.learning_state === "learned";
  const needsReview = state?.learning_state === "needs_review";
  const available = Boolean(word.audio.available && word.audio.url);
  return <View style={{ borderBottomWidth: 1, borderColor: color.line }}>
    <View style={[row, { gap: 8 }]}>
      <Press label={`${open ? "Collapse" : "Expand"} ${word.text}`} expanded={open} onPress={onExpand} style={[row, grow, styles.entry]}>
        <View style={[grow, { gap: 7 }, wide && row]}>
          <View style={[wide && grow, { gap: 3 }]}>
            <WordText size={19} regular selectable={false}>{word.text}</WordText>
            <Label size={12} muted>{topicLabel(word.category)}</Label>
            {(learned || needsReview) && <Label size={12}>{learned ? "Learned" : "Needs review"}</Label>}
          </View>
          <Meanings word={word} compact growInRow={wide} />
        </View>
        <Chevron open={open} />
      </Press>
      <View style={{ alignSelf: "flex-start", paddingTop: 12 }}>
        <Heart word={word} favorite={state?.is_favorite ?? false} disabled={saving} onPress={onFavorite} />
        <IconButton name={playing ? "pause" : "volume"} tint={available ? color.ink : color.muted}
          label={available ? `${playing ? "Pause" : "Play"} ${word.text} pronunciation` : `Audio unavailable for ${word.text}`} disabled={!available} onPress={onPlay} />
      </View>
    </View>
    {open && <View style={[styles.detail, { backgroundColor: color.tint }]}>
      {!!word.transliteration && <Label muted size={13}>{word.transliteration}</Label>}
      <Meanings word={word} sideBySide />
      {word.translations.filter((item) => item.context_note || !["en", "am"].includes(item.language_code)).map((item, index) =>
        <View key={`${item.language_code}-${index}`} style={{ gap: 4 }}>
          <Label size={12} muted>{item.language_code === "en" ? "Example" : item.language_code === "am" ? "አውድ" : languageLabel(item.language_code)}</Label>
          <WordText size={13} regular>{item.context_note ?? item.meaning}</WordText>
        </View>)}
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        <Button title={learned ? "Learned" : "Mark learned"} icon={learned ? "check" : undefined} disabled={saving || learned}
          onPress={() => onSave({ learning_state: "learned" })} style={[styles.action, styles.flexAction]} />
        <Button title={needsReview ? "Added to review" : "Needs review"} disabled={saving || needsReview}
          onPress={() => onSave({ learning_state: "needs_review" })} style={[styles.action, styles.flexAction]} />
      </View>
      <Button title="Practice this word" kind="gold" icon="arrow" disabled={saving} onPress={onPractice} style={styles.action} />
    </View>}
  </View>;
}

function FeaturedWord({ word, wide, favorite, saving, playing, onPlay, onFavorite }: {
  word: DictionaryWord; wide: boolean; favorite: boolean; saving?: boolean; playing: boolean; onPlay: () => void; onFavorite: () => void;
}) {
  const color = usePalette();
  const [hidden, setHidden] = useState(false);
  return <View style={[styles.feature, wide && { width: 280 }, { backgroundColor: color.tint }]}>
    <View style={[row, { justifyContent: "space-between" }]}><Title>A word to remember</Title><Teacher size={48} /></View>
    <WordText size={32} regular>{word.text}</WordText>
    {!!word.transliteration && <Label muted size={13}>{word.transliteration}</Label>}
    <Label muted size={12}>{topicLabel(word.category)} · {topicLabel(word.difficulty)}</Label>
    <View style={{ minHeight: 116, marginTop: 12 }} accessibilityLiveRegion="polite">
      {hidden ? <View style={{ gap: 8 }}><Label size={14}>What does it mean?</Label><Label size={13} muted>Say it before you peek.</Label></View> : <Meanings word={word} />}
    </View>
    <Press label={hidden ? "Reveal meaning" : "Try to recall"} selected={hidden} onPress={() => setHidden(!hidden)} style={styles.recall}>
      <Label size={13} style={{ textDecorationLine: "underline", textDecorationColor: color.gold }}>{hidden ? "Reveal meaning" : "Try to recall"}</Label>
    </Press>
    <View style={[row, { justifyContent: "space-between" }]}>
      <Button title={playing ? "Pause" : "Listen"} icon={playing ? "pause" : "volume"} disabled={!word.audio.available || !word.audio.url} onPress={onPlay} style={styles.action} />
      <Heart word={word} favorite={favorite} disabled={saving} onPress={onFavorite} />
    </View>
  </View>;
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
  page: { gap: 24 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  alignEnd: { textAlign: "right" },
  field: { minHeight: 48, borderWidth: 1, borderRadius: 6, paddingLeft: 14, paddingRight: 6 },
  topic: { paddingRight: 12 },
  modal: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.38)" },
  picker: { width: "100%", maxWidth: 480, alignSelf: "center", borderWidth: 1, borderRadius: 8, padding: 12 },
  filter: { minHeight: 44, borderRadius: 6, paddingHorizontal: 12 },
  iconButton: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 6 },
  entry: { minHeight: 126, paddingVertical: 16, gap: 12 },
  translationLine: { flexDirection: "row", alignItems: "baseline" },
  detail: { padding: 16, gap: 14, borderRadius: 6, marginBottom: 16 },
  action: { borderRadius: 6, minHeight: 44 },
  flexAction: { flexGrow: 1 },
  loadMore: { alignSelf: "center", marginTop: 24 },
  empty: { padding: 20, borderWidth: 1, borderRadius: 8, gap: 14 },
  feature: { padding: 20, borderRadius: 8, gap: 8 },
  recall: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
});
