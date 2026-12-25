import { passMarkFor, roundResultCopy } from "../../../web/src/lib/pass-mark.ts";
import { learningLanguages, type LearningLanguage } from "../../../web/src/lib/languages.ts";
import { currentLanguage, dateLocale, msg, t, tn, type AppLanguage } from "./translate.ts";

/** Names that come from the API or from code shared with the website, listed so they get translated. */
export const sharedLabels = [
  msg("Afaan Oromoo"), msg("Amharic"), msg("Tigrinya"),
  msg("Vocabulary review"), msg("Beginner"), msg("Elementary"), msg("Upper intermediate"), msg("Intermediate"), msg("Advanced"),
  msg("Adjectives"), msg("Animals"), msg("Body"), msg("Common expressions"), msg("Education"), msg("Everyday"), msg("Family"),
  msg("Feelings"), msg("Food"), msg("Food and drinks"), msg("Geography culture"), msg("Greetings"), msg("Numbers"),
  msg("Places"), msg("Pronouns questions"), msg("Time"), msg("Travel"), msg("Verbs"), msg("Weather nature"), msg("Work market"),
  msg("Mon"), msg("Tue"), msg("Wed"), msg("Thu"), msg("Fri"), msg("Sat"), msg("Sun"),
  // Why a Fidel Quest conversation is locked
  msg("Finish the previous conversation first."), msg("Collect the required words in Learn or the dictionary."),
  msg("Some required words are waiting for approved audio."), msg("This saved quest uses an older version. Please contact support."),
  // roundResultCopy
  msg("All fixed."), msg("Every word remembered."), msg("You passed."),
  // encouragementFor
  msg("Let’s make some connections."), msg("Pick a word, then find its meaning. You can start on either side."),
  msg("Not this pair. Try another."), msg("You’re still learning the connection. Give it another look."),
  msg("A word for next time."), msg("Mistakes are part of learning. Take a look at the answer below."),
  msg("Keep going. You’re learning."), msg("One missed word doesn’t undo your practice."),
  msg("Let’s give this word another look."), msg("Read it once more, then carry on. You’re building familiarity."),
  msg("You found the connection!"), msg("That extra try counts as practice. We’ll revisit this word."),
  msg("All pairs found!"), msg("Your answers are saved. Ready for the next step?"),
  msg("Your practice is paying off. Keep that rhythm."),
  msg("Well remembered!"), msg("One more word to take into your next conversation."),
  msg("That’s it!"), msg("A little practice makes the words more familiar."),
  msg("You made the connection!"), msg("Keep going, one word at a time."),
];

/**
 * Errors that keep their English message where they are thrown, listed so screens can show them translated.
 * They come from the API, from code shared with the website, or from this app.
 */
export const errorMessages = [
  msg("You’re still offline. Reconnect and try again."), msg("Close Fidel and open it again to retry."),
  msg("Couldn’t open the Fidel website."), msg("Please sign in again to continue."), msg("Startup request timed out."),
  msg("Couldn’t save the alarm on this phone."), msg("Your pair could not be saved."), msg("Couldn’t load the remaining words."),
  msg("The lesson has not been saved as complete."), msg("The review has not been saved as complete."),
  msg("Your account could not be loaded."), msg("Couldn’t save your settings."), msg("Couldn’t complete the account action."),
  msg("Unable to save your answer."), msg("Mobile sign-in hasn’t been enabled for Fidel in Clerk yet."),
  msg("You have sent several notes recently. Please try again later."),
  msg("Use 3 to 24 characters."), msg("Use letters, numbers, spaces, periods, hyphens or apostrophes."), msg("Please choose a different name."),
  msg("No words need review."), msg("No words are due yet."), msg("Learn at least two words before starting a memory check."),
  msg("The session token is invalid or has expired."),
];

/** Each app language in its own words, so people can find theirs. */
export const appLanguageNames: Record<AppLanguage, string> = { en: "English", am: "አማርኛ" };

/** A learning language's name in the app's language. */
export const courseName = (code: LearningLanguage) => t(learningLanguages[code].name);

/**
 * A word category, lesson title or difficulty, already formatted for display. The API writes these in
 * different cases ("Common Expressions", "common_expressions"), so they are matched in sentence case.
 */
export function topicText(value: string) {
  const plain = value.replace(/[_-]/g, " ").toLowerCase();
  const key = plain.slice(0, 1).toUpperCase() + plain.slice(1);
  // "Home" on its own is the app's first tab, so the topic has its own entry.
  const topic = key === "Home" ? msg("House and home") : key;
  const translated = t(topic);
  return translated === topic ? value : translated;
}

export const wordCount = (count: number) => tn(count, "{count} word", "{count} words");
export const dayStreak = (count: number) => tn(count, "{count}-day streak", "{count}-day streak");

/** "Mon, Dec 21: studied", for screen readers. */
export function studyDayLabel(day: { date: string; label: string; state: "studied" | "open" | "upcoming" }) {
  const date = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
  const state = day.state === "studied" ? t("studied") : day.state === "upcoming" ? t("upcoming") : t("no study recorded");
  return `${t(day.label)}, ${date}: ${state}`;
}

/**
 * A word's meanings in reading order. English leads, except in the Amharic app when there is an Amharic meaning.
 * The second is missing only when there is no Amharic meaning.
 */
export function orderedMeanings(english: string, amharic: string | null | undefined): [string, string | null] {
  return amharic && currentLanguage() === "am" ? [amharic, english] : [english, amharic ?? null];
}

/** Both meanings on one line, with `missing` in place of an Amharic meaning that doesn't exist. */
export function meaningLine(english: string, amharic: string | null | undefined, missing?: string) {
  const [main, second] = orderedMeanings(english, amharic);
  return [main, second ?? missing].filter(Boolean).join(" · ");
}

/** The results screen's heading, worded like the website's `roundResultCopy`. */
export function resultCopy(correct: number, total: number, retried: boolean): { title: string; detail: string | null } {
  const copy = roundResultCopy(correct, total, retried);
  if (copy.detail === null) return { title: t(copy.title), detail: null };
  return {
    title: tn(total - correct, "Let’s fix this word.", "Let’s fix these {count}."),
    detail: t("You need {needed} of {total} to pass.", { needed: passMarkFor(total), total }),
  };
}

/** Sign-in errors from Clerk by code. In English, Clerk's own message is used. */
const authErrors: Record<string, string> = {
  form_password_incorrect: msg("That password isn’t right. Try again, or reset it."),
  form_code_incorrect: msg("That code isn’t right. Check the email and try again."),
  verification_expired: msg("That code has expired. Ask for a new one."),
  form_identifier_not_found: msg("We couldn’t find an account with that email address."),
  form_identifier_exists: msg("An account with that email address already exists. Sign in instead."),
  form_param_format_invalid: msg("Check your email address and try again."),
  form_password_length_too_short: msg("Choose a longer password."),
  form_password_pwned: msg("That password has appeared in a data leak. Choose a different one."),
  too_many_requests: msg("Too many tries. Wait a moment, then try again."),
};
export function authErrorText(error: { code?: string; message?: string; longMessage?: string } | undefined) {
  const fallback = t("We couldn’t finish that step. Please try again.");
  if (currentLanguage() === "en") return error?.longMessage ?? error?.message ?? fallback;
  const known = error?.code ? authErrors[error.code] : undefined;
  return known ? t(known) : fallback;
}
