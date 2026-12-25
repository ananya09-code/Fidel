import { am } from "./am.ts";

/**
 * The app's own language, separate from the language being learned.
 * English text is the key: `t("Start lesson")` returns the entry from the chosen language's list,
 * or the English itself when that entry is missing.
 */
export type AppLanguage = "en" | "am";
export type Values = Record<string, string | number>;

/** Languages a learner can choose. Add one here only after a native speaker has checked its list. */
export const appLanguages: readonly AppLanguage[] = ["en"];

const lists: Record<Exclude<AppLanguage, "en">, Record<string, string>> = { am };

let current: AppLanguage = "en";

export const currentLanguage = () => current;
export function setCurrentLanguage(language: AppLanguage) { current = language; }

/** For dates and numbers. Fidel's English has always used US dates. */
export const dateLocale = () => current === "en" ? "en-US" : current;

/** The language to use for a saved choice or a phone locale such as "am-ET", if learners can choose it. */
export function supportedLanguage(value: string | null | undefined, available = appLanguages): AppLanguage | undefined {
  const code = value?.toLowerCase().split(/[-_]/)[0];
  return available.find((language) => language === code);
}

const lookup = (text: string) => current === "en" ? undefined : lists[current][text];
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

/** The translated text, split around its `{name}` placeholders so a screen can put links or styled text there. */
export const tParts = (text: string) => t(text).split(/(\{\w+\})/).filter(Boolean);

/** An error whose message is already in the app's language. */
export class TranslatedError extends Error {}

/**
 * What to show for an error. Errors keep their English message, so crash reports stay readable.
 * Outside English, one that isn't in the list gets the fallback instead of an English sentence.
 */
export function errorText(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return t(fallback);
  if (error instanceof TranslatedError) return error.message;
  return lookup(error.message) ?? (current === "en" ? error.message : t(fallback));
}
