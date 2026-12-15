import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

export type Appearance = "light" | "dark" | "system";

// The signed-in learner's theme, kept on the phone so launch and loading screens use it
// before preferences arrive from the API. It is cleared on sign-out, so the sign-in
// screens follow the phone's own light or dark setting.
const key = "fidel.appearance";
const listeners = new Set<() => void>();
let current: Appearance | undefined = read();

function read(): Appearance | undefined {
  try {
    const value = SecureStore.getItem(key);
    return value === "light" || value === "dark" || value === "system" ? value : undefined;
  } catch {
    return undefined;
  }
}

function publish(value: Appearance | undefined) {
  if (value === current) return;
  current = value;
  listeners.forEach((listener) => listener());
}

export function rememberAppearance(value: Appearance) {
  if (value === current) return;
  publish(value);
  void SecureStore.setItemAsync(key, value).catch(() => undefined);
}

export function forgetAppearance() {
  publish(undefined);
  void SecureStore.deleteItemAsync(key).catch(() => undefined);
}

export function useSavedAppearance() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => current);
}

export function isDark(appearance: Appearance | undefined, system: string | null | undefined) {
  return appearance === "dark" || ((appearance === "system" || !appearance) && system === "dark");
}
