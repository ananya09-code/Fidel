import assert from "node:assert/strict";
import test from "node:test";
import { cardColor, cardColors } from "../src/review/card-colors.ts";

const luminance = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
  .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
const contrast = (a, b) => { const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (high + 0.05) / (low + 0.05); };

test("card text is readable on both sides in light and dark", () => {
  for (const color of [...cardColors.light, ...cardColors.dark]) {
    assert.ok(contrast(color.front, color.ink) >= 4.5, `front ${color.front}`);
    assert.ok(contrast(color.back, color.backInk) >= 4.5, `back ${color.back}`);
  }
});

test("neighbouring cards never share a colour", () => {
  for (let index = 0; index < 12; index += 1) assert.notEqual(cardColor(index, false).front, cardColor(index + 1, false).front);
});
