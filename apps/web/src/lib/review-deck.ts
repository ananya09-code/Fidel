/** Pure state for the Review page flashcard deck (no React, no network). */

export type DeckState = {
  /** Word ids in the order the learner goes through them. */
  order: string[];
  /** Current card. Equal to `order.length` once every card has been seen. */
  index: number;
  /** Cards whose meaning the learner hid. Each card has its own button. */
  hidden: string[];
  /** Last move, so the view knows which way to animate. */
  direction: "next" | "previous" | "none";
  /** Bumped on every shuffle so the view can replay its shuffle animation. */
  shuffleCount: number;
};

export type DeckAction =
  | { type: "sync"; ids: string[] }
  | { type: "next" }
  | { type: "previous" }
  | { type: "toggleMeaning" }
  | { type: "shuffle"; seed: number }
  | { type: "restart" };

export const initialDeckState: DeckState = { order: [], index: 0, hidden: [], direction: "none", shuffleCount: 0 };

/** Small seeded PRNG so a shuffle is reproducible in tests. */
function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleIds(ids: readonly string[], seed: number): string[] {
  const random = mulberry32(seed);
  const result = [...ids];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  // A shuffle that keeps the same top card feels broken: always deal a new first card.
  if (result.length > 1 && result[0] === ids[0]) {
    const swap = 1 + Math.floor(random() * (result.length - 1));
    [result[0], result[swap]] = [result[swap], result[0]];
  }
  return result;
}

export function deckReducer(state: DeckState, action: DeckAction): DeckState {
  switch (action.type) {
    case "sync": {
      const present = new Set(action.ids);
      const kept = state.order.filter((id) => present.has(id));
      const known = new Set(kept);
      const order = [...kept, ...action.ids.filter((id) => !known.has(id))];
      if (order.length === state.order.length && order.every((id, position) => id === state.order[position])) return state;
      return { ...state, order, index: Math.min(state.index, order.length), hidden: state.hidden.filter((id) => present.has(id)) };
    }
    case "next":
      if (state.index >= state.order.length) return state;
      return { ...state, index: state.index + 1, direction: "next" };
    case "previous":
      if (state.index === 0) return state;
      return { ...state, index: state.index - 1, direction: "previous" };
    case "toggleMeaning": {
      const id = state.order[state.index];
      if (id === undefined) return state;
      const hidden = state.hidden.includes(id) ? state.hidden.filter((item) => item !== id) : [...state.hidden, id];
      return { ...state, hidden };
    }
    case "shuffle":
      return { ...state, order: shuffleIds(state.order, action.seed), index: 0, direction: "none", shuffleCount: state.shuffleCount + 1 };
    case "restart":
      return { ...state, index: 0, direction: "none" };
  }
}

export function learnedWordsLabel(count: number) {
  return count === 1 ? "1 word learned" : `${count.toLocaleString("en")} words learned`;
}
