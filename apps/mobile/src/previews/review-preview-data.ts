import type { ReviewOverview as ReviewData, SpacedReviewOverview } from "@/lib/api/reviews";

export const sampleReviewWords: ReviewData["queue"] = [
  { id: "hello", text: "Akkam", meaning: "Hello", amharic: "ሰላም", category: "greetings", audio_url: null },
  { id: "thanks", text: "Galatoomi", meaning: "Thank you", amharic: "አመሰግናለሁ", category: "greetings", audio_url: null },
  { id: "water", text: "Bishaan", meaning: "Water", amharic: "ውሃ", category: "food", audio_url: null },
  { id: "coffee", text: "Buna", meaning: "Coffee", amharic: "ቡና", category: "food", audio_url: null },
  { id: "milk", text: "Aannan", meaning: "Milk", amharic: "ወተት", category: "food", audio_url: null },
  { id: "house", text: "Mana", meaning: "House", amharic: "ቤት", category: "common_words", audio_url: null },
  { id: "sun", text: "Aduu", meaning: "Sun", amharic: "ፀሐይ", category: "common_words", audio_url: null },
];

export const sampleReview: ReviewData = {
  queue: sampleReviewWords,
  active_session: null,
  history: [4, 5, 3, 5, 4].map((correct_count, index) => ({
    id: `sample-history-${index}`, total_count: 5, correct_count,
    completed_at: new Date(Date.now() - (index * 2 + 1) * 86_400_000).toISOString(),
  })),
};
export const sampleQuiz: SpacedReviewOverview = {
  scheduled_count: sampleReviewWords.length, due_count: 4, next_review_at: null, active_session: null,
  interval_days: [3, 14, 30, 90, 180, 365],
};
