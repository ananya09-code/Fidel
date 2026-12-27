import { FlexWidget, TextWidget, type WidgetRepresentation } from "react-native-android-widget";
import { widgetLink, type WidgetView } from "./widget-snapshot";

// A plain stand-in layout so the data, refresh and taps can be tested on a phone.
// The final look replaces this file once a design is chosen.

type Colors = { bg: `#${string}`; ink: `#${string}`; muted: `#${string}`; gold: `#${string}` };
const light: Colors = { bg: "#ffffff", ink: "#193b31", muted: "#53645c", gold: "#e9a033" };
const dark: Colors = { bg: "#252e27", ink: "#e7ede6", muted: "#b0bcb2", gold: "#e9a033" };

const ethiopic = (text: string) => (/[\u1200-\u137f]/.test(text) ? "noto-serif-ethiopic" : "Manrope-Bold");

function Body({ view, compact, c }: { view: WidgetView; compact: boolean; c: Colors }) {
  const open = { clickAction: "OPEN_URI", clickActionData: { uri: widgetLink() } } as const;
  if (view.kind !== "ready") {
    const line = view.kind === "signed-out" ? "Open Fidel to sign in" : "Open Fidel to see today’s word";
    return <FlexWidget clickAction="OPEN_APP" accessibilityLabel={line}
      style={{ height: "match_parent", width: "match_parent", backgroundColor: c.bg, borderRadius: 24, padding: 16, justifyContent: "center" }}>
      <TextWidget text={line} style={{ fontSize: 16, fontFamily: "Manrope-Bold", color: c.ink }} />
    </FlexWidget>;
  }
  const streak = `${view.streak} ${view.streak === 1 ? "day" : "days"}`;
  const word = view.word;
  const label = word ? `${word.text}${word.meaning ? `, ${word.meaning}` : ""}. Streak ${streak}.` : `Streak ${streak}. Open Fidel for today’s word.`;
  return <FlexWidget {...open} accessibilityLabel={label}
    style={{ height: "match_parent", width: "match_parent", backgroundColor: c.bg, borderRadius: 24, padding: compact ? 12 : 16,
      flexDirection: compact ? "row" : "column", justifyContent: "space-between", alignItems: compact ? "center" : "flex-start" }}>
    <FlexWidget style={{ flexDirection: "column", flex: 1 }}>
      <TextWidget text={word?.text ?? "Today’s word"} maxLines={1} truncate="END"
        style={{ fontSize: compact ? 22 : 30, fontFamily: ethiopic(word?.text ?? ""), color: c.ink }} />
      {!compact && <TextWidget text={word?.meaning ?? "Tap to open Fidel"} maxLines={1} truncate="END"
        style={{ fontSize: 14, fontFamily: "Manrope-Regular", color: c.muted }} />}
    </FlexWidget>
    <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
      <TextWidget text={streak} style={{ fontSize: 14, fontFamily: "Manrope-Bold", color: view.studiedToday ? c.gold : c.muted }} />
      {!!word?.audio && <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: widgetLink(true) }} accessibilityLabel="Hear the word"
        style={{ marginLeft: 12, width: 40, height: 40, borderRadius: 20, backgroundColor: c.gold, justifyContent: "center", alignItems: "center" }}>
        <TextWidget text="▶" style={{ fontSize: 14, color: "#25372c" }} />
      </FlexWidget>}
    </FlexWidget>
  </FlexWidget>;
}

/** Below this height (dp) the widget uses its one-row layout. */
const COMPACT_BELOW = 110;

export function renderWordWidget(view: WidgetView, height: number): WidgetRepresentation {
  const compact = height < COMPACT_BELOW;
  const appearance = view.kind === "signed-out" ? "system" : view.appearance;
  if (appearance === "light") return <Body view={view} compact={compact} c={light} />;
  if (appearance === "dark") return <Body view={view} compact={compact} c={dark} />;
  // Follow the phone: Android switches between the two without waking the app.
  return { light: <Body view={view} compact={compact} c={light} />, dark: <Body view={view} compact={compact} c={dark} /> };
}
