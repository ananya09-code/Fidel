import { passMarkFor, lessonFeedback } from "../lib/pass-mark.ts";
import { learningLanguages, type LearningLanguage } from "../lib/languages.ts";
import { currentLanguage, dateLocale, msg, t, tn } from "./translate.ts";

/** Names that come from the API or from code shared with the phone app, listed so they get translated. */
export const sharedLabels = [
  msg("Afaan Oromoo"), msg("Amharic"), msg("Tigrinya"),
  msg("Vocabulary review"), msg("Beginner"), msg("Elementary"), msg("Upper intermediate"), msg("Intermediate"), msg("Advanced"),
  msg("Adjectives"), msg("Animals"), msg("Body"), msg("Common expressions"), msg("Education"), msg("Everyday"), msg("Family"),
  msg("Feelings"), msg("Food"), msg("Food and drinks"), msg("Geography culture"), msg("Greetings"), msg("Numbers"),
  msg("Places"), msg("Pronouns questions"), msg("Time"), msg("Travel"), msg("Verbs"), msg("Weather nature"), msg("Work market"), msg("Nature"),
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

/** Errors that keep their English message where they are thrown, listed so pages can show them translated. */
export const errorMessages = [
  msg("Your session has expired. Please sign in again."), msg("Unable to save your answer."),
  msg("The lesson has not been saved as complete."), msg("The review has not been saved as complete."),
  msg("You have sent several notes recently. Please try again later."),
  msg("Use letters, numbers, spaces, periods, hyphens or apostrophes."), msg("Please choose a different name."),
  msg("No words need review."), msg("No words are due yet."), msg("Learn at least two words before starting a memory check."),
  msg("The session token is invalid or has expired."),
  // use-push-device
  msg("Notifications are blocked in your browser settings."), msg("Allow notifications in your browser to use this feature."),
  msg("Notifications are not available yet."),
  msg("Your browser couldn't connect to its push service. If you use Brave, turn on ‘Use Google services for push messaging’ in Privacy and security, then try again. Otherwise, check your connection or try another browser."),
];

/** A learning language's name in the website's language. */
export const courseName = (code: LearningLanguage) => t(learningLanguages[code].name);

/**
 * A word category, lesson title or difficulty for display. The API writes these in different cases
 * ("Common Expressions", "common_expressions"), so they are matched in sentence case.
 */
export function topicText(value: string) {
  const spaced = value.replaceAll("_", " ").trim();
  const shown = spaced ? spaced[0].toUpperCase() + spaced.slice(1) : value;
  const plain = shown.replaceAll("-", " ").toLowerCase();
  const key = plain.slice(0, 1).toUpperCase() + plain.slice(1);
  // "Home" on its own is the first page, so the topic has its own entry.
  const topic = key === "Home" ? msg("House and home") : key;
  const translated = t(topic);
  return translated === topic ? shown : translated;
}

/** "Mon, Dec 21: studied", for screen readers. */
export function studyDayLabel(day: { date: string; label: string }, state: string) {
  const date = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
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

/** True when the Amharic meaning should be read before the English one. */
export const amharicLeads = (amharic: string | null | undefined) => Boolean(amharic) && currentLanguage() === "am";
