import { Search, X } from "lucide-react";
import type { WordCategory } from "@/lib/api/words";
import { t } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";

type DictionaryFiltersProps = {
  query: string;
  onQueryChange: (query: string) => void;
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  categories: WordCategory[];
  guideReady?: boolean;
};

export function DictionaryFilters({ query, onQueryChange, activeCategory, onCategoryChange, categories, guideReady = false }: DictionaryFiltersProps) {
  return <section className="dict-filters" data-guide-target={guideReady ? "Dictionary" : undefined} aria-label={t("Find vocabulary")}>
    <div className="dict-search"><Search size={18} aria-hidden="true" />
      <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={t("Search a word or meaning")} aria-label={t("Search dictionary")} />
      {query && <button type="button" className="dict-icon-button" onClick={() => onQueryChange("")} aria-label={t("Clear search")}><X size={18} aria-hidden="true" /></button>}
    </div>
    <label className="dict-category"><span>{t("Topic")}</span><select value={activeCategory} onChange={(event) => onCategoryChange(event.target.value)}>
      <option value="All words">{t("All topics")}</option>
      {activeCategory !== "All words" && !categories.some((item) => item.name === activeCategory) && <option value={activeCategory}>{topicText(activeCategory)}</option>}
      {categories.map((item) => <option key={item.name} value={item.name}>{topicText(item.name)} ({item.word_count})</option>)}
    </select></label>
  </section>;
}
