import type { FeedbackCategory, FeedbackSubmission } from "@/lib/api/feedback";

export const feedbackMessageLimit = 3000;

const screenPaths = {
  Home: "/Home",
  Learn: "/Learn",
  Review: "/review",
  Dictionary: "/dictionary",
  Profile: "/profile",
  Settings: "/settings",
  Quest: "/quest",
};

export function feedbackPagePath(screen: keyof typeof screenPaths, lesson?: string) {
  return lesson ? `/Learn/${encodeURIComponent(lesson)}` : screenPaths[screen];
}

export function feedbackSubmission(category: FeedbackCategory, note: string, pagePath: string, contactAllowed: boolean): FeedbackSubmission | null {
  const message = note.trim();
  if (Array.from(message).length < 10 || message.length > feedbackMessageLimit) return null;
  return { category, message, page_path: pagePath, contact_allowed: contactAllowed };
}
