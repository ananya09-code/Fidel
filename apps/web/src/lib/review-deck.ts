import { tn } from "../i18n/translate.ts";

export * from "./deck-state.ts";

export function learnedWordsLabel(count: number) {
  return tn(count, "{count} word learned", "{count} words learned", { count: count.toLocaleString("en") });
}
