import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import { setLanguageSource, supportedLanguage, type AppLanguage } from "./translate";

const COOKIE = "fidel-language";

/** The visitor's own choice, then the first language their browser asks for. */
const requestLanguage = createIsomorphicFn()
  .server((): AppLanguage => {
    try {
      return supportedLanguage(getCookie(COOKIE))
        ?? supportedLanguage(getRequestHeader("accept-language")?.split(",")[0]?.split(";")[0]) ?? "en";
    } catch {
      return "en"; // Outside a request, such as while the server starts.
    }
  })
  // The server wrote the language on <html>, so the first render in the browser always matches it.
  .client((): AppLanguage => supportedLanguage(document.documentElement.lang) ?? "en");

setLanguageSource(requestLanguage);

const savedChoice = () => supportedLanguage(document.cookie.match(/(?:^|;\s*)fidel-language=(\w+)/)?.[1]);

/** Remember the language in this browser and show the page in it. A full load keeps the server's page and every text in step. */
export function chooseAppLanguage(language: AppLanguage) {
  const secure = location.protocol === "https:" ? ";secure" : "";
  document.cookie = `${COOKIE}=${language};path=/;max-age=31536000;samesite=lax${secure}`;
  // If cookies are blocked, reloading would change nothing, so stay on the page.
  if (language !== document.documentElement.lang && savedChoice() === language) location.reload();
}

/**
 * Use the language saved in the account when nothing has been chosen in this browser.
 * "en" is also what accounts start with, so it isn't treated as a choice.
 */
export function adoptAccountLanguage(saved: string) {
  const language = supportedLanguage(saved);
  if (!savedChoice() && language && language !== "en") chooseAppLanguage(language);
}
