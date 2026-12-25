import { View } from "react-native";
import { chooseAppLanguage, useAppLanguage } from "../i18n/app-language";
import { appLanguageNames } from "../i18n/labels";
import { appLanguages } from "../i18n/translate";
import { Label, Press, row, usePalette } from "../ui";

/** Picks the app's language before there is an account. Hidden while English is the only choice. */
export function LanguageSwitch({ disabled }: { disabled?: boolean }) {
  const color = usePalette();
  const current = useAppLanguage();
  if (appLanguages.length < 2) return null;
  return <View accessibilityRole="radiogroup" style={[row, { gap: 4, justifyContent: "center" }]}>
    {appLanguages.map((language) => <Press key={language} label={appLanguageNames[language]} selected={language === current} disabled={disabled}
      onPress={() => chooseAppLanguage(language)} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}>
      <Label size={13} strong={language === current} muted={language !== current}
        style={{ textDecorationLine: language === current ? "underline" : "none", textDecorationColor: color.gold }}>{appLanguageNames[language]}</Label>
    </Press>)}
  </View>;
}
