import { chooseAppLanguage } from "@/i18n/app-language";
import { appLanguageNames, appLanguages, currentLanguage, t } from "@/i18n/translate";
import "./language-switch.css";

/** Picks the website's language. Each language is written in its own words, so people can find theirs. */
export function LanguageSwitch() {
  return <div className="language-switch" role="group" aria-label={t("Website language")}>
    {appLanguages.map((code) => <button key={code} type="button" lang={code} aria-pressed={currentLanguage() === code}
      onClick={() => chooseAppLanguage(code)}>{appLanguageNames[code]}</button>)}
  </div>;
}
