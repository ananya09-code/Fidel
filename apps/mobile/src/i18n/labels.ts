import { passMarkFor, lessonFeedback } from "../../../web/src/lib/pass-mark.ts";
import { learningLanguages, type LearningLanguage } from "../../../web/src/lib/languages.ts";
import { currentLanguage, dateLocale, msg, t, tn, type AppLanguage } from "./translate.ts";

/** Names that come from the API or from code shared with the website, listed so they get translated. */
export const sharedLabels = [
  msg("Afaan Oromoo"), msg("Amharic"), msg("Tigrinya"),
  msg("Vocabulary review"), msg("Beginner"), msg("Elementary"), msg("Upper intermediate"), msg("Intermediate"), msg("Advanced"),
  msg("Adjectives"), msg("Animals"), msg("Body"), msg("Common expressions"), msg("Education"), msg("Everyday"), msg("Family"),
  msg("Feelings"), msg("Food"), msg("Food and drinks"), msg("Geography culture"), msg("Greetings"), msg("Home"), msg("Numbers"),
  msg("Places"), msg("Pronouns questions"), msg("Time"), msg("Travel"), msg("Verbs"), msg("Weather nature"), msg("Work market"),
  msg("Mon"), msg("Tue"), msg("Wed"), msg("Thu"), msg("Fri"), msg("Sat"), msg("Sun"),
  // Why a Fidel Quest conversation is locked
  msg("Finish the previous conversation first."), msg("Collect the required words in Learn or the dictionary."),
  msg("Some required words are waiting for approved audio."), msg("This saved quest uses an older version. Please contact support."),
  // lessonFeedback
  msg("Session finished"), msg("Session passed!"), msg("Retry complete!"), msg("Lesson complete!"),
  msg("You got every missed word right. Your first score stays the same."),
  msg("You got every word right on your first try."),
  msg("You passed. You can practise the missed words now or keep going."),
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
  const translated = t(key);
  return translated === key ? value : translated;
}

export const wordCount = (count: number) => tn(count, "{count} word", "{count} words");
export const dayStreak = (count: number) => tn(count, "{count}-day streak", "{count}-day streak");

/** "Mon, Dec 21: studied", for screen readers. */
export function studyDayLabel(day: { date: string; label: string; state: "studied" | "open" | "upcoming" }) {
  const date = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
  const state = day.state === "studied" ? t("studied") : day.state === "upcoming" ? t("upcoming") : t("no study recorded");
  return `${t(day.label)}, ${date}: ${state}`;
}

/** Localize the shared outcome, including the number of outstanding retries. */
export function resultCopy(correct: number, total: number, pending: number, retried: boolean, complete: boolean) {
  const copy = lessonFeedback(correct, total, pending, retried, complete);
  const title = t(copy.title);
  if (copy.detail === null) {
    const detail = tn(pending,
      "You needed {needed} of {total} to pass. Get the last word right to continue.",
      "You needed {needed} of {total} to pass. Get these {count} words right to continue.",
      { needed: passMarkFor(total), total });
    return { title, detail };
  }
  const detail = t(copy.detail);
  return { title, detail: complete ? [detail, t("Keep reviewing to build mastery.")].join(" ") : detail };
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
