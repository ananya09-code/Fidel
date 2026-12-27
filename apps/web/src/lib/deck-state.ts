/** Pure state for the flashcard deck, shared with the mobile app (no React, no network, no text). */

export type DeckState = {
  /** Word ids in the order the learner goes through them. */
  order: string[];
  /** Current card. Equal to `order.length` once every card has been seen. */
  index: number;
  revealed: boolean;
  /** Last move, so the view knows which way to animate. */
  direction: "next" | "previous" | "none";
  /** Bumped on every shuffle so the view can replay its shuffle animation. */
  shuffleCount: number;
};

export type DeckAction =
  | { type: "sync"; ids: string[] }
  | { type: "next" }
  | { type: "previous" }
  | { type: "flip" }
  | { type: "shuffle"; seed: number }
  | { type: "restart" };

export const initialDeckState: DeckState = { order: [], index: 0, revealed: false, direction: "none", shuffleCount: 0 };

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
      // Nobody has moved yet, so follow the server: words learned since the last visit belong on top.
      const untouched = state.index === 0 && !state.revealed && state.direction === "none" && state.shuffleCount === 0;
      const present = new Set(action.ids);
      const kept = state.order.filter((id) => present.has(id));
      const known = new Set(kept);
      const order = untouched ? action.ids : [...kept, ...action.ids.filter((id) => !known.has(id))];
      if (order.length === state.order.length && order.every((id, position) => id === state.order[position])) return state;
      return { ...state, order, index: Math.min(state.index, order.length) };
    }
    case "next":
      if (state.index >= state.order.length) return state;
      return { ...state, index: state.index + 1, revealed: false, direction: "next" };
    case "previous":
      if (state.index === 0) return state;
      return { ...state, index: state.index - 1, revealed: false, direction: "previous" };
    case "flip":
      if (state.index >= state.order.length) return state;
      return { ...state, revealed: !state.revealed };
    case "shuffle":
      return { ...state, order: shuffleIds(state.order, action.seed), index: 0, revealed: false, direction: "none", shuffleCount: state.shuffleCount + 1 };
    case "restart":
      return { ...state, index: 0, revealed: false, direction: "none" };
  }
}

export const HIDE_MEANING_KEY = "fidel.review-deck.hide-meaning";

type MinimalStorage = Pick<Storage, "getItem" | "setItem">;

export function readHideMeaning(storage: MinimalStorage | undefined | null): boolean {
  try {
    return storage?.getItem(HIDE_MEANING_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeHideMeaning(storage: MinimalStorage | undefined | null, value: boolean) {
  try {
    storage?.setItem(HIDE_MEANING_KEY, String(value));
  } catch {
    // Private browsing or a full quota: the toggle still works for this visit.
  }
}
