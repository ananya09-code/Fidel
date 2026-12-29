import * as SecureStore from "expo-secure-store";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

/**
 * Fidel Admin design tokens. Deep Fidel green for structure and primary
 * actions, one warm gold accent for "where you are" (active tab, progress),
 * and neutral, slightly green-tinted surfaces. Light and dark are designed
 * together; the person picks System, Light or Dark in Settings.
 */
const light = {
  scheme: "light" as "light" | "dark",
  bg: "#F5F6F2",
  surface: "#FFFFFF",
  surfaceAlt: "#ECEFE9",
  sunken: "#E4E8E1",
  raised: "#FFFFFF",
  ink: "#13261F",
  inkSoft: "#3D4F47",
  muted: "#66756D",
  line: "#DDE3DB",
  primary: "#1E4536",
  onPrimary: "#FFFFFF",
  primarySoft: "#DCE9E1",
  onPrimarySoft: "#163829",
  accent: "#D38F22",
  accentSoft: "#F6E6C8",
  success: "#2B6A48",
  successSoft: "#DFF0E5",
  danger: "#A2382C",
  dangerSoft: "#F8E4E0",
  scrim: "rgba(10, 20, 16, 0.45)",
};

const dark: typeof light = {
  scheme: "dark",
  bg: "#0E1311",
  surface: "#161D1A",
  surfaceAlt: "#1D2622",
  sunken: "#232E29",
  raised: "#34433C",
  ink: "#E9EFEA",
  inkSoft: "#C3CEC7",
  muted: "#93A39A",
  line: "#29352F",
  primary: "#CBE5D5",
  onPrimary: "#0D1F17",
  primarySoft: "#24392F",
  onPrimarySoft: "#CBE5D5",
  accent: "#E9AA4A",
  accentSoft: "#3A2E1B",
  success: "#9ED3B2",
  successSoft: "#1C3328",
  danger: "#F0A497",
  dangerSoft: "#3A221E",
  scrim: "rgba(0, 0, 0, 0.6)",
};

export type Palette = typeof light;
export type Appearance = "system" | "light" | "dark";

export const fonts = {
  regular: "Geist",
  medium: "GeistMedium",
  semibold: "GeistSemiBold",
  bold: "GeistBold",
  ethiopic: "NotoEthiopic",
  ethiopicBold: "NotoEthiopicSemiBold",
};

export const fontFiles = {
  Geist: require("../assets/fonts/Geist-Regular.ttf"),
  GeistMedium: require("../assets/fonts/Geist-Medium.ttf"),
  GeistSemiBold: require("../assets/fonts/Geist-SemiBold.ttf"),
  GeistBold: require("../assets/fonts/Geist-Bold.ttf"),
  NotoEthiopic: require("../assets/fonts/NotoSansEthiopic-Regular.ttf"),
  NotoEthiopicSemiBold: require("../assets/fonts/NotoSansEthiopic-SemiBold.ttf"),
};

/** Type scale: one display size for the word under review, then a calm ladder. */
export const type = {
  display: { fontFamily: fonts.semibold, fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  headline: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  number: { fontFamily: fonts.semibold, fontSize: 26, lineHeight: 30, letterSpacing: -0.6, fontVariant: ["tabular-nums" as const] },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

const ETHIOPIC = /[\u1200-\u139F\u2D80-\u2DDF\uAB00-\uAB2F]/;
export const isEthiopic = (text: string) => ETHIOPIC.test(text);

type ThemeValue = { c: Palette; appearance: Appearance; setAppearance: (value: Appearance) => void };
const ThemeContext = createContext<ThemeValue>({ c: light, appearance: "system", setAppearance: () => {} });
const APPEARANCE_KEY = "fidel.admin.appearance";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>("system");

  useEffect(() => {
    SecureStore.getItemAsync(APPEARANCE_KEY)
      .then((saved) => { if (saved === "light" || saved === "dark" || saved === "system") setAppearanceState(saved); })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const resolved = appearance === "system" ? (system === "dark" ? "dark" : "light") : appearance;
    return {
      c: resolved === "dark" ? dark : light,
      appearance,
      setAppearance: (next) => {
        setAppearanceState(next);
        void SecureStore.setItemAsync(APPEARANCE_KEY, next).catch(() => {});
      },
    };
  }, [appearance, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => use(ThemeContext);
export const usePalette = () => use(ThemeContext).c;
export const isDark = (c: Palette) => c.scheme === "dark";
