import notifee from "react-native-notify-kit";
import { AppRegistry } from "react-native";
import { registerRootComponent } from "expo";
import App from "./src/App";
import { AlarmRoot } from "./src/alarms/AlarmScreen";
import { alarmSupported, handleAlarmEvent } from "./src/alarms/alarms";
import { handleReminderEvent } from "./src/notifications/reminders";
import { startMonitoring, wrapRoot } from "./src/monitoring";

// Crash reports start first so problems during startup are caught too.
startMonitoring();

// Alarm buttons (Snooze, Done) work while the app is closed, and a tapped reminder opens Learn or Review.
// Expo Go and iOS have no alarm module, so nothing is registered there.
if (alarmSupported) {
  notifee.onBackgroundEvent(async (event) => { await handleAlarmEvent(event); await handleReminderEvent(event); });
  notifee.onForegroundEvent((event) => { void handleAlarmEvent(event); void handleReminderEvent(event); });
}
// The full-screen alarm activity renders this component over the lock screen.
AppRegistry.registerComponent("fidel-alarm", () => AlarmRoot);
registerRootComponent(wrapRoot(App));
