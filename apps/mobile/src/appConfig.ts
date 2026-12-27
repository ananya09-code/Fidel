/** Shared by the main app and the full-screen alarm, without the main app's startup side effects. */
export const publicKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

export const fonts = {
  Manrope: require("../assets/fonts/Manrope-Regular.ttf"),
  ManropeBold: require("../assets/fonts/Manrope-Bold.ttf"),
  Ethiopic: require("../assets/fonts/noto-serif-ethiopic.ttf"),
  Merriweather: require("../assets/fonts/Merriweather-Bold.ttf"),
  // The big words on flashcards. Fredoka has no Ge’ez letters, so Noto Sans Ethiopic is used for those.
  Fredoka: require("../assets/fonts/Fredoka-SemiBold.ttf"),
  EthiopicBold: require("../assets/fonts/NotoSansEthiopic-ExtraBold.ttf"),
};
