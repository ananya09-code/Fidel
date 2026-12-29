import assert from "node:assert/strict";
import { test } from "node:test";
import { blocksOpeningChrome, isInAppBrowser, openInChromeUrl, platformFromAgent } from "../src/lib/platform.ts";

test("visitors are sorted by device so the landing page offers the right first step", () => {
  assert.equal(platformFromAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "android");
  assert.equal(platformFromAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1"), "ios");
  // iPadOS asks for the desktop site but still has touch.
  assert.equal(platformFromAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 5), "ios");
  assert.equal(platformFromAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 0), "desktop");
  assert.equal(platformFromAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36"), "desktop");
});

test("visitors inside another Android app are told to open Chrome, and real browsers are left alone", () => {
  const android = "Mozilla/5.0 (Linux; Android 14; SM-A145F Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
  assert.equal(isInAppBrowser(android), true);
  assert.equal(isInAppBrowser(`${android.replace("; wv", "")} musical_ly_2023 BytedanceWebview/d8a21c6`), true);
  assert.equal(isInAppBrowser(`${android.replace("; wv", "")} [FB_IAB/FB4A;FBAV/440.0.0.0;]`), true);
  assert.equal(isInAppBrowser(`${android.replace("; wv", "")} Instagram 300.0.0.0 Android`), true);
  assert.equal(isInAppBrowser(`${android} [LinkedInApp]/4.1.1040`), true);
  assert.equal(isInAppBrowser(`${android.replace("; wv", "")} [LinkedInApp]/4.1.1040`), true);
  assert.equal(isInAppBrowser("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"), false);
  assert.equal(isInAppBrowser("Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36"), false);
  assert.equal(isInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Instagram 300.0"), false);
});

test("the Chrome link carries the full page address", () => {
  assert.equal(openInChromeUrl("https://www.fidelapp.et/download"), "intent://www.fidelapp.et/download#Intent;scheme=https;package=com.android.chrome;end");
});

test("apps that block opening Chrome get the copy button instead of one that does nothing", () => {
  for (const app of ["[LinkedInApp]/4.1.1040", "Snapchat/13.0", "musical_ly_2023 BytedanceWebview/d8a21c6"]) assert.equal(blocksOpeningChrome(`Mozilla/5.0 (Linux; Android 14; wv) ${app}`), true);
  for (const app of ["Instagram 300.0.0.0 Android", "[FB_IAB/FB4A;FBAV/440.0.0.0;]", "Chrome/131.0.0.0 Mobile Safari/537.36"]) assert.equal(blocksOpeningChrome(`Mozilla/5.0 (Linux; Android 14) ${app}`), false);
});
