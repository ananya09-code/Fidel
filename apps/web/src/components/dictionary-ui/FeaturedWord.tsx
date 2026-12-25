import { useState } from "react";
import { Heart, Volume2 } from "lucide-react";
import { FidelTeacherMark } from "@/components/common-ui/FidelTeacherMark";
import type { DictionaryWord } from "@/lib/api/words";
import { t } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";
import { MeaningOrder } from "@/i18n/parts";

type FeaturedWordProps = {
  word: DictionaryWord;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onPlayAudio: (word: DictionaryWord) => void;
  isUpdating?: boolean;
};

export function FeaturedWord({ word, isFavorite, onToggleFavorite, onPlayAudio, isUpdating }: FeaturedWordProps) {
  const [hiddenWordId, setHiddenWordId] = useState<string | null>(null);
  const hidden = hiddenWordId === word.id;
  const english = word.translations.find((item) => item.language_code === "en")?.meaning ?? word.meaning;
  const amharic = word.translations.find((item) => item.language_code === "am")?.meaning;
  return <aside className="dict-feature" aria-labelledby="dict-feature-title">
    <div className="dict-feature-heading"><h2 id="dict-feature-title">{t("A word to remember")}</h2><FidelTeacherMark className="dict-teacher" /></div>
    <p className="dict-feature-word">{word.text}</p>
    {word.transliteration && <p className="dict-pronunciation">{word.transliteration}</p>}
    <p className="dict-meta">{topicText(word.category)} · {topicText(word.difficulty)}</p>
    <div className="dict-recall-space" aria-live="polite">{hidden ? <p>{t("What does it mean?")}<span>{t("Say it before you peek.")}</span></p> : <dl><MeaningOrder amharic={amharic}><div><dt>{t("English")}</dt><dd>{english ?? t("Translation unavailable")}</dd></div><div><dt>{t("Amharic")}</dt><dd lang="am">{amharic ?? t("Translation unavailable")}</dd></div></MeaningOrder></dl>}</div>
    <button type="button" className="dict-recall" onClick={() => setHiddenWordId(hidden ? null : word.id)} aria-pressed={hidden}>{hidden ? t("Reveal meaning") : t("Try to recall")}</button>
    <div className="dict-feature-actions"><button type="button" className="dict-secondary" onClick={() => onPlayAudio(word)} disabled={!word.audio?.available || !word.audio.url}><Volume2 size={17} aria-hidden="true" />{t("Listen")}</button><button type="button" className="dict-icon-button" onClick={() => onToggleFavorite(word.id)} disabled={isUpdating} aria-pressed={isFavorite} aria-label={isFavorite ? t("Remove featured word from favorites") : t("Add featured word to favorites")}><Heart size={19} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" /></button></div>
  </aside>;
}
