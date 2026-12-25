import { useEffect } from "react";
import { usePreferences } from "@/hooks/use-preferences";
import { adoptAccountLanguage } from "@/i18n/app-language";

/** Brings the language saved in the account to a browser where none has been chosen. */
export function AccountLanguageSync() {
  const saved = usePreferences().data?.interface_language;
  useEffect(() => { if (saved) adoptAccountLanguage(saved); }, [saved]);
  return null;
}
