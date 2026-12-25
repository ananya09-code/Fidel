import { am } from "./am.ts";

/**
 * The website's own language, separate from the language being learned.
 * English text is the key: `t("Start lesson")` returns the entry from the chosen language's list,
 * or the English itself when that entry is missing.
 */
export type AppLanguage = "en" | "am";
export type Values = Record<string, string | number>;

/** Languages a visitor can choose, each in its own words. Add one only after a native speaker has checked its list. */
export const appLanguageNames: Record<AppLanguage, string> = { en: "English", am: "አማርኛ" };
export const appLanguages = Object.keys(appLanguageNames) as AppLanguage[];

const lists: Record<Exclude<AppLanguage, "en">, Record<string, string>> = { am };

// Many visitors share one server, so the language is looked up on each call instead of being stored here.
let source: () => AppLanguage = () => "en";
export function setLanguageSource(read: () => AppLanguage) { source = read; }
export const currentLanguage = () => source();

/** For dates and numbers. */
export const dateLocale = () => currentLanguage() === "en" ? "en-US" : currentLanguage();

/** The language to use for a saved choice or a browser locale such as "am-ET", if visitors can choose it. */
export function supportedLanguage(value: string | null | undefined): AppLanguage | undefined {
  const code = value?.trim().toLowerCase().split(/[-_]/)[0];
  return appLanguages.find((language) => language === code);
}

/**
 * The account's saved language, or the page's own when they differ, such as after a choice on the front page.
 * A saved language the website doesn't have yet shows as English and is kept.
 */
export function shownLanguage<T extends string>(saved: T): T | AppLanguage {
  return (supportedLanguage(saved) ?? "en") === currentLanguage() ? saved : currentLanguage();
}

function lookup(text: string) {
  const language = currentLanguage();
  return language === "en" ? undefined : lists[language][text];
}
const fill = (text: string, values?: Values) => values
  ? text.replace(/\{(\w+)\}/g, (match, name: string) => name in values ? String(values[name]) : match) : text;

/** Translate text, filling `{name}` placeholders. */
export function t(text: string, values?: Values): string {
  return fill(lookup(text) ?? text, values);
}

/** Translate text that depends on a count, which is available as `{count}`. */
export function tn(count: number, one: string, many: string, values?: Values): string {
  return t(count === 1 ? one : many, { count, ...values });
}

/** Marks text that is defined in one place and passed to `t` where it is shown. */
export const msg = <T extends string>(text: T): T => text;

/** What to show for an error. Outside English, one that isn't in the list gets the fallback instead of an English sentence. */
export function errorText(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return t(fallback);
  return lookup(error.message) ?? (currentLanguage() === "en" ? error.message : t(fallback));
}
