import notifee from "react-native-notify-kit";
import { AppRegistry } from "react-native";
import { registerRootComponent } from "expo";
import App from "./src/App";
import { AlarmRoot } from "./src/AlarmScreen";
import { alarmSupported, handleAlarmEvent } from "./src/alarms";

// Alarm buttons (Snooze, Done) work while the app is closed.
// Expo Go and iOS have no alarm module, so nothing is registered there.
if (alarmSupported) {
  notifee.onBackgroundEvent(handleAlarmEvent);
  notifee.onForegroundEvent((event) => { void handleAlarmEvent(event); });
}
// The full-screen alarm activity renders this component over the lock screen.
AppRegistry.registerComponent("fidel-alarm", () => AlarmRoot);
registerRootComponent(App);
