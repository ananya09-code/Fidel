import { File, Paths } from "expo-file-system";
import type { WidgetSnapshot } from "./widget-snapshot";

// A plain file, not SecureStore, so the widget can still read it right after the phone restarts.
// It holds no secrets: the daily word, the streak and the learner's theme.
const file = () => new File(Paths.document, "fidel-widget.json");

export function readSnapshot(): WidgetSnapshot | null {
  try {
    const target = file();
    if (!target.exists) return null;
    const value = JSON.parse(target.textSync()) as WidgetSnapshot;
    return value?.version === 1 ? value : null;
  } catch {
    return null;
  }
}

export function saveSnapshot(snapshot: WidgetSnapshot) {
  file().writeSync(JSON.stringify(snapshot));
}

export function clearSnapshot() {
  try {
    const target = file();
    if (target.exists) target.delete();
  } catch {
    // Nothing saved, or already gone.
  }
}
