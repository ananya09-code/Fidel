import { Platform, TurboModuleRegistry } from "react-native";

/** Home-screen widgets exist only in an Android build that includes them, not in Expo Go or on iOS. */
export const widgetsSupported = Platform.OS === "android" && TurboModuleRegistry.get("AndroidWidget") != null;

/** The name in app.json's widget list. */
export const WORD_WIDGET = "WordOfTheDay";
