export type CardColor = { front: string; ink: string; back: string; backInk: string };

/** Green, clay, sky, plum and gold. Each has a full front and a soft back, and its text meets 4.5:1 on both. */
const light: CardColor[] = [
  { front: "#1f6b4a", ink: "#fff8ea", back: "#dcefdf", backInk: "#174f37" },
  { front: "#b94726", ink: "#fff8ea", back: "#fbe2d7", backInk: "#85301a" },
  { front: "#2a5c94", ink: "#fff8ea", back: "#dbe8f6", backInk: "#1c4372" },
  { front: "#7d3560", ink: "#fff8ea", back: "#f3deea", backInk: "#642a4c" },
  { front: "#eba52f", ink: "#33230a", back: "#fcebc6", backInk: "#5e3f09" },
];
const dark: CardColor[] = [
  { ...light[0], front: "#267a55", back: "#17382a", backInk: "#c9ecd4" },
  { ...light[1], back: "#44231a", backInk: "#ffd3c2" },
  { ...light[2], front: "#30669f", back: "#1b3350", backInk: "#cfe3f8" },
  { ...light[3], front: "#8a3d6b", back: "#3e2033", backInk: "#f5d0e4" },
  { ...light[4], back: "#43320f", backInk: "#fbdf9f" },
];

/** The colour changes with each card in the stack and repeats after five. */
export const cardColor = (index: number, isDark: boolean) => (isDark ? dark : light)[index % light.length];
export const cardColors = { light, dark };
