import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

type FidelAlarmNative = {
  alarmActivity: string;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  finishAlarm(link: string | null): void;
};

/** Android-only native helpers. Missing in Expo Go and on iOS. */
const native = Platform.OS === "android" ? requireOptionalNativeModule<FidelAlarmNative>("FidelAlarm") : null;

export const alarmSupported = !!native;
export const alarmActivity = native?.alarmActivity ?? null;
export const canUseFullScreenIntent = () => native?.canUseFullScreenIntent() ?? false;
export const openFullScreenIntentSettings = () => native?.openFullScreenIntentSettings();
export const finishAlarm = (link: string | null = null) => native?.finishAlarm(link);
