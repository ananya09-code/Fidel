import assert from "node:assert/strict";
import { test } from "node:test";
import { platformFromAgent } from "../src/lib/platform.ts";

test("visitors are sorted by device so the landing page offers the right first step", () => {
  assert.equal(platformFromAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "android");
  assert.equal(platformFromAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1"), "ios");
  // iPadOS asks for the desktop site but still has touch.
  assert.equal(platformFromAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 5), "ios");
  assert.equal(platformFromAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 0), "desktop");
  assert.equal(platformFromAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36"), "desktop");
});
