// Loaded only when widgetsSupported is true: the widget library throws on import where it isn't built in.
import { registerWidgetTaskHandler, requestWidgetUpdate, type WidgetTaskHandlerProps } from "react-native-android-widget";
import { getDailyWord } from "@/lib/api/words";
import { WORD_WIDGET } from "./widgets-supported";
import { needsWord, widgetView, widgetWord, type WidgetSnapshot } from "./widget-snapshot";
import { readSnapshot, saveSnapshot } from "./widget-store";
import { renderWordWidget } from "./WordWidget";

/** The daily word needs no sign-in, so a new day's word can be fetched while the app is closed. */
async function fetchTodaysWord(snapshot: WidgetSnapshot, now: Date): Promise<WidgetSnapshot> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const word = widgetWord(await getDailyWord(snapshot.language, controller.signal), now);
    if (!word) return snapshot;
    const next = { ...snapshot, word };
    // The app may have signed out or saved newer data while this request ran.
    const current = readSnapshot();
    if (!current || current.userId !== snapshot.userId || current.savedAt !== snapshot.savedAt) return current ?? snapshot;
    saveSnapshot(next);
    return next;
  } catch {
    return snapshot;
  } finally {
    clearTimeout(timer);
  }
}

async function handleWidgetTask({ widgetAction, widgetInfo, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  const now = new Date();
  let snapshot = readSnapshot();
  if (snapshot && needsWord(snapshot, now)) snapshot = await fetchTodaysWord(snapshot, now);
  renderWidget(renderWordWidget(widgetView(snapshot, now), widgetInfo.height));
}

export function registerWidgets() {
  registerWidgetTaskHandler(handleWidgetTask);
}

/** Redraws every Fidel widget on the home screen from the saved snapshot. */
export async function redrawWidgets() {
  await requestWidgetUpdate({
    widgetName: WORD_WIDGET,
    renderWidget: (info) => renderWordWidget(widgetView(readSnapshot(), new Date()), info.height),
  });
}
