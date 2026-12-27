/** Shared by the main app and the full-screen alarm, without the main app's startup side effects. */
export const publicKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

export const fonts = {
  Manrope: require("../assets/fonts/Manrope-Regular.ttf"),
  ManropeMedium: require("../assets/fonts/Manrope-Medium.ttf"),
  ManropeBold: require("../assets/fonts/Manrope-Bold.ttf"),
  Ethiopic: require("../assets/fonts/noto-serif-ethiopic.ttf"),
  Merriweather: require("../assets/fonts/Merriweather-Bold.ttf"),
};
