import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { currentLanguage, setCurrentLanguage, supportedLanguage, type AppLanguage } from "./translate.ts";

// The app language chosen on this phone. It is kept after signing out, so the sign-in screens stay in it.
const key = "fidel.app-language";
const listeners = new Set<() => void>();
let choice = read();
setCurrentLanguage(choice ?? phoneLanguage());

function read(): AppLanguage | undefined {
  try {
    return supportedLanguage(SecureStore.getItem(key));
  } catch {
    return undefined;
  }
}

function phoneLanguage(): AppLanguage {
  try {
    return supportedLanguage(Intl.DateTimeFormat().resolvedOptions().locale) ?? "en";
  } catch {
    return "en";
  }
}

/** The learner's own choice, or undefined while Fidel follows the phone. */
export const appLanguageChoice = () => choice;

export function chooseAppLanguage(language: AppLanguage) {
  if (language === choice) return;
  choice = language;
  setCurrentLanguage(language);
  listeners.forEach((listener) => listener());
  void SecureStore.setItemAsync(key, language).catch(() => undefined);
}

/**
 * Use the language saved in the account when nothing has been chosen on this phone.
 * "en" is also what accounts start with, so it isn't treated as a choice.
 */
export function adoptAccountLanguage(saved: string) {
  const language = supportedLanguage(saved);
  if (!choice && language && language !== "en") chooseAppLanguage(language);
}

/** Read once at the top of the app, so a change redraws every screen. */
export function useAppLanguage() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, currentLanguage);
}
