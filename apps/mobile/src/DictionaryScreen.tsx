import { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import type { DictionaryWord, WordCategory } from "@/lib/api/words";
import type { LearningState, VocabularyState } from "@/lib/api/vocabulary";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { topicName } from "./LearnerScreens";
import { Audio, Button, Card, Copy, grow, Icon, IconButton, Label, Loading, Press, Problem, row, Teacher, usePalette, WordText } from "./ui";

type Props = {
  language: LearningLanguage;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: () => void;
  onClearSearch: () => void;
  topic?: string;
  onTopicChange: (topic?: string) => void;
  categories: WordCategory[];
  words: DictionaryWord[];
  states: Map<string, VocabularyState>;
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  onClearFilters: () => void;
  total: number;
  hasNextPage: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  loading: boolean;
  error?: unknown;
  onRetry: () => void;
  loadMoreError?: unknown;
  onRetryLoadMore: () => void;
  saveError?: unknown;
  updating: boolean;
  onToggleFavorite: (word: DictionaryWord) => void;
  onSetLearningState: (word: DictionaryWord, state: LearningState) => void;
  onPractice: (word: DictionaryWord) => void;
  preview?: boolean;
};

function meaning(word: DictionaryWord, language: "en" | "am") {
  return word.translations.find((entry) => entry.language_code === language)?.meaning
    ?? (language === "en" ? word.meaning : null) ?? "Translation unavailable";
}

export function DictionaryScreen(props: Props) {
  const color = usePalette();
  const [expanded, setExpanded] = useState<string>();
  const [hiddenFeatured, setHiddenFeatured] = useState<string>();
  const visible = props.favoritesOnly
    ? props.words.filter((word) => props.states.get(word.id)?.is_favorite)
    : props.words;
  const featured = !props.input && !props.topic && !props.favoritesOnly ? props.words[0] : undefined;
  const topics = props.topic && !props.categories.some((entry) => entry.name === props.topic)
    ? [{ name: props.topic, word_count: 0 }, ...props.categories] : props.categories;

  return <View style={{ gap: 24 }}>
    <View style={[row, { alignItems: "flex-start", justifyContent: "space-between", gap: 12 }]}>
      <View style={grow}>
        <Label size={27} strong style={{ letterSpacing: -0.8 }}>Dictionary</Label>
        <Label size={13} muted>A word found. A conversation closer.</Label>
      </View>
      <View style={{ alignItems: "flex-end", paddingTop: 5 }}>
        <Label size={12}>{learningLanguages[props.language].name}</Label>
        <Label size={10} muted>English + Amharic</Label>
      </View>
    </View>

    <View style={{ gap: 12 }}>
      <View style={[row, { paddingLeft: 13, borderColor: color.line, backgroundColor: color.panel,
        borderWidth: 1, borderRadius: 8, minHeight: 50 }]}>
        <Icon name="search" size={18} tint={color.muted} />
        <TextInput accessibilityLabel="Search dictionary" placeholder="Search a word or meaning"
          placeholderTextColor={color.muted} value={props.input} onChangeText={(value) => { setExpanded(undefined); props.onInputChange(value); }}
          onSubmitEditing={props.onSearch} returnKeyType="search" autoCapitalize="none"
          style={[grow, { color: color.ink, fontFamily: "Manrope", paddingVertical: 10, fontSize: 14 }]} />
        {props.input.length > 0 && <IconButton name="close" label="Clear search" onPress={props.onClearSearch} />}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 7 }}>
        {[undefined, ...topics.map((entry) => entry.name)].map((name) => <Press key={name ?? "all"} label={name ? `${topicName(name)} topic` : "All topics"}
          selected={name === props.topic} onPress={() => { setExpanded(undefined); props.onTopicChange(name); }}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 13, borderRadius: 8,
            borderWidth: 1, borderColor: name === props.topic ? color.ink : color.line,
            backgroundColor: name === props.topic ? color.tint : color.panel }}>
          <Label size={12} strong={name === props.topic}>{name ? topicName(name) : "All topics"}</Label>
        </Press>)}
      </ScrollView>
    </View>

    {Boolean(props.saveError) && <Problem error={props.saveError} />}
    {props.loading ? <Loading label="Loading dictionary" /> : props.error ? <Problem error={props.error} retry={props.onRetry} /> : <>
      {featured && <View style={{ padding: 18, borderRadius: 14, borderWidth: 1, borderColor: color.line,
        backgroundColor: color.panel, gap: 16 }}>
        <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
          <View style={{ gap: 3 }}><Label size={17} strong>A word to remember</Label>
            <Label size={11} muted>{learningLanguages[props.language].name}</Label></View>
          <Teacher size={42} />
        </View>
        <View style={{ borderLeftWidth: 3, borderColor: color.gold, paddingLeft: 15, gap: 3,
          minHeight: 70, justifyContent: "center" }}><WordText size={34}>{featured.text}</WordText>
          {featured.transliteration && <Label size={12} muted>{featured.transliteration}</Label>}
          <View style={[row, { gap: 7 }]}>
            <View style={{ width: 6, height: 6, backgroundColor: color.gold, transform: [{ rotate: "45deg" }] }} />
            <Label size={11} muted>{topicName(featured.category)}</Label>
          </View>
        </View>
        <View style={{ minHeight: 87, padding: 14, borderRadius: 8, backgroundColor: color.tint,
          justifyContent: "center" }} accessibilityLiveRegion="polite">
          {hiddenFeatured === featured.id ? <View style={{ gap: 3 }}><Label strong>What does it mean?</Label>
            <Label size={12} muted>Say it before you reveal.</Label></View> :
            <View style={[row, { alignItems: "flex-start", gap: 12 }]}>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}><Label size={11} muted>English</Label>
                <Label size={14}>{meaning(featured, "en")}</Label></View>
              <View style={{ flex: 1, minWidth: 0, gap: 4, borderLeftWidth: 1, borderColor: color.line,
                paddingLeft: 12 }}><Label size={11} muted>Amharic</Label>
                <WordText size={14}>{meaning(featured, "am")}</WordText></View>
            </View>}
        </View>
        <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 9, gap: 4 }}>
          <View style={[row, { justifyContent: "space-between", gap: 12, flexWrap: "wrap" }]}>
            {featured.audio.available && featured.audio.url ? <Audio key={featured.id} url={featured.audio.url} label={featured.text} />
              : <Label size={11} muted style={{ flex: 1 }}>No approved recording yet.</Label>}
            <Press label={hiddenFeatured === featured.id ? "Reveal meaning" : "Try to recall"}
              selected={hiddenFeatured === featured.id} onPress={() => setHiddenFeatured(hiddenFeatured === featured.id ? undefined : featured.id)}
              style={{ minHeight: 44, justifyContent: "center" }}>
              <Label size={13} style={{ textDecorationLine: "underline", textDecorationColor: color.gold }}>
                {hiddenFeatured === featured.id ? "Reveal meaning" : "Try to recall"}</Label>
            </Press>
          </View>
          <Button title={props.states.get(featured.id)?.is_favorite ? "Remove favorite" : "Save favorite"} kind="quiet"
            disabled={props.updating} onPress={() => props.onToggleFavorite(featured)} style={{ alignSelf: "flex-start" }} />
        </View>
      </View>}

      <View style={{ gap: 14 }}>
        <View style={[row, { justifyContent: "space-between", alignItems: "center" }]}>
          <View style={grow}><Label size={17} strong>{props.favoritesOnly ? "Your favorites" : "Explore words"}</Label>
            <Label size={12} muted>{props.favoritesOnly ? `${visible.length} favorites in loaded words` : `${props.words.length} of ${props.total} words`}</Label></View>
          <Press label="Favorites" selected={props.favoritesOnly} onPress={props.onToggleFavoritesOnly}
            style={[row, { minHeight: 44, paddingHorizontal: 10, borderRadius: 8, backgroundColor: props.favoritesOnly ? color.tint : "transparent" }]}>
            <Icon name="bookmark" size={17} tint={props.favoritesOnly ? color.gold : color.ink} /><Label size={12}>Favorites</Label>
          </Press>
        </View>
        {visible.length ? <View style={{ borderTopWidth: 1, borderColor: color.line }}>
          {visible.map((word) => {
            const state = props.states.get(word.id);
            const opened = expanded === word.id;
            return <View key={word.id} style={{ borderBottomWidth: 1, borderColor: color.line }}>
              <View style={[row, { alignItems: "flex-start", gap: 5 }]}>
                <Press label={`${opened ? "Collapse" : "Expand"} ${word.text}`} expanded={opened}
                  onPress={() => setExpanded(opened ? undefined : word.id)} style={[grow, { paddingVertical: 16, gap: 9 }]}>
                  <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
                    <View style={grow}><WordText size={20}>{word.text}</WordText>
                      <Label size={11} muted>{topicName(word.category)}{state && state.learning_state !== "learning"
                        ? ` · ${state.learning_state === "learned" ? "Learned" : "Needs review"}` : ""}</Label></View>
                    <View style={{ transform: [{ rotate: opened ? "180deg" : "0deg" }], paddingTop: 6 }}><Icon name="chevron" size={17} tint={color.muted} /></View>
                  </View>
                  <View style={[row, { alignItems: "flex-start", gap: 12 }]}>
                    <View style={grow}><Label size={10} muted>English</Label><Label size={13}>{meaning(word, "en")}</Label></View>
                    <View style={grow}><Label size={10} muted>Amharic</Label><WordText size={13}>{meaning(word, "am")}</WordText></View>
                  </View>
                </Press>
                <IconButton name="bookmark" label={state?.is_favorite ? `Remove ${word.text} from favorites` : `Save ${word.text} as favorite`}
                  tint={state?.is_favorite ? color.gold : color.muted} disabled={props.updating}
                  onPress={() => props.onToggleFavorite(word)} />
              </View>
              {opened && <View style={{ backgroundColor: color.tint, borderRadius: 8, padding: 15, marginBottom: 14, gap: 13 }}>
                {word.transliteration && <Label size={12} muted>{word.transliteration}</Label>}
                {word.translations.filter((item) => item.context_note).map((item) => <View key={item.language_code} style={{ gap: 3 }}>
                  <Label size={11} muted>{item.language_code === "en" ? "Example" : item.language_code === "am" ? "አውድ" : item.language_code}</Label>
                  <Label size={13}>{item.context_note}</Label></View>)}
                {word.audio.available && word.audio.url ? <Audio key={word.id} url={word.audio.url} label={word.text} />
                  : <Label size={12} muted>No approved recording yet.</Label>}
                <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
                  <Button title={state?.learning_state === "learned" ? "Learned" : "Mark learned"} icon="check"
                    disabled={props.updating || state?.learning_state === "learned"}
                    onPress={() => props.onSetLearningState(word, "learned")} />
                  <Button title={state?.learning_state === "needs_review" ? "Added to review" : "Needs review"}
                    disabled={props.updating || state?.learning_state === "needs_review"}
                    onPress={() => props.onSetLearningState(word, "needs_review")} />
                </View>
                <Button title="Practice this word" kind="gold" icon="arrow" disabled={props.updating}
                  onPress={() => props.onPractice(word)} />
              </View>}
            </View>;
          })}
        </View> : <Card style={{ borderRadius: 8, padding: 20 }}>
          <Label strong>{props.favoritesOnly ? "No favorites in these words" : "No words found"}</Label>
          <Copy>{props.favoritesOnly ? props.hasNextPage ? "Load more words to keep looking, or change your filters." : "Save a word to find it here."
            : props.input || props.topic ? "Try another word, meaning or topic." : "No words are available for this course yet."}</Copy>
          <Button title="Clear filters" onPress={props.onClearFilters} style={{ alignSelf: "flex-start" }} />
        </Card>}
        {Boolean(props.loadMoreError) && <Problem error={props.loadMoreError} retry={props.onRetryLoadMore} />}
        {props.hasNextPage && <Button title="Load more words" busy={props.loadingMore} onPress={props.onLoadMore} style={{ alignSelf: "center" }} />}
      </View>
      <Label size={11} muted>{props.preview ? "Preview changes reset when you leave this screen." : "Favorites and word progress are saved to your account."}</Label>
    </>}
  </View>;
}
